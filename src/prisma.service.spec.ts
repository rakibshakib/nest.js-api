import 'dotenv/config';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  let service: PrismaService;

  beforeAll(() => {
    service = new PrismaService();
  });

  afterAll(async () => {
    await service.$disconnect();
  });

  it('connects to Postgres and returns null for an unknown email', async () => {
    await expect(
      service.user.findUnique({
        where: { email: 'nonexistent-login-test@example.com' },
      }),
    ).resolves.toBeNull();
  });
});
