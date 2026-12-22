import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from 'src/prisma.service';
import { RedisService } from 'src/redis/redis.service';
import { CategoryService } from './category.service';

describe('CategoryService', () => {
  let service: CategoryService;

  const prismaMock = {
    category: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const redisMock = {
    get: jest.fn(),
    set: jest.fn(),
    delByPattern: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    redisMock.set.mockResolvedValue(true);
    redisMock.delByPattern.mockResolvedValue(0);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoryService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: RedisService, useValue: redisMock },
      ],
    }).compile();

    service = module.get<CategoryService>(CategoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns cached categories without querying the database', async () => {
    const cached = {
      data: [{ id: 1, name: 'Cached' }],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    redisMock.get.mockResolvedValue(cached);

    const result = await service.findAll(20, 1, false);

    expect(result).toEqual(cached);
    expect(prismaMock.category.findMany).not.toHaveBeenCalled();
    expect(redisMock.set).not.toHaveBeenCalled();
  });

  it('queries the database on cache miss and stores the result', async () => {
    redisMock.get.mockResolvedValue(null);
    prismaMock.category.findMany.mockResolvedValue([{ id: 2, name: 'Fresh' }]);
    prismaMock.category.count.mockResolvedValue(1);
    prismaMock.$transaction.mockImplementation(
      async (queries: Promise<unknown>[]) => Promise.all(queries),
    );

    const result = await service.findAll(20, 1, false);

    expect(prismaMock.category.findMany).toHaveBeenCalled();
    expect(result.data).toEqual([{ id: 2, name: 'Fresh' }]);
    expect(redisMock.set).toHaveBeenCalledWith(
      expect.stringContaining('categories:'),
      expect.objectContaining({
        meta: expect.objectContaining({ total: 1 }),
      }),
      300,
    );
  });

  it('invalidates category cache after create', async () => {
    prismaMock.category.create.mockResolvedValue({ id: 3, name: 'New' });

    await service.create(
      { name: 'New', description: 'desc' } as never,
      { sub: 1, email: 'a@example.com' },
    );

    expect(redisMock.delByPattern).toHaveBeenCalledWith('categories:*');
  });
});
