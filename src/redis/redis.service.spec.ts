import { RedisService } from './redis.service';

describe('RedisService', () => {
  const fakeClient = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    ping: jest.fn(),
    quit: jest.fn(),
    disconnect: jest.fn(),
    on: jest.fn(),
    scanStream: jest.fn(),
  };

  let service: RedisService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RedisService(fakeClient as never);
  });

  it('parses JSON value from Redis', async () => {
    fakeClient.get.mockResolvedValue(JSON.stringify({ a: 1 }));

    await expect(service.get<{ a: number }>('key')).resolves.toEqual({ a: 1 });
    expect(fakeClient.get).toHaveBeenCalledWith('key');
  });

  it('returns null on cache miss', async () => {
    fakeClient.get.mockResolvedValue(null);

    await expect(service.get('missing')).resolves.toBeNull();
  });

  it('returns null instead of throwing when Redis fails', async () => {
    fakeClient.get.mockRejectedValue(new Error('connection refused'));

    await expect(service.get('key')).resolves.toBeNull();
  });

  it('serializes value with EX ttl', async () => {
    fakeClient.set.mockResolvedValue('OK');

    await expect(service.set('key', { a: 1 }, 60)).resolves.toBe(true);
    expect(fakeClient.set).toHaveBeenCalledWith('key', '{"a":1}', 'EX', 60);
  });

  it('uses default ttl of 300 seconds', async () => {
    fakeClient.set.mockResolvedValue('OK');

    await service.set('key', 'value');

    expect(fakeClient.set).toHaveBeenCalledWith('key', '"value"', 'EX', 300);
  });

  it('deletes all keys matching a pattern', async () => {
    fakeClient.scanStream.mockReturnValue(
      (async function* () {
        yield ['categories:1', 'categories:2'];
        yield [];
      })(),
    );
    fakeClient.del.mockResolvedValue(2);

    await expect(service.delByPattern('categories:*')).resolves.toBe(2);
    expect(fakeClient.del).toHaveBeenCalledWith(
      'categories:1',
      'categories:2',
    );
  });

  it('ping returns true when Redis responds PONG', async () => {
    fakeClient.ping.mockResolvedValue('PONG');

    await expect(service.ping()).resolves.toBe(true);
  });
});
