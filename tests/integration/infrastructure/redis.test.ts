import { createRedisClient, closeRedis } from '@/infrastructure/redis';
import { RedisConfigImpl } from '@/config/infra';

// Skip tests if no Redis is available
const describeWithRedis = process.env.SKIP_REDIS_TESTS ? describe.skip : describe;

describeWithRedis('Redis Infrastructure', () => {
  let redis: Awaited<ReturnType<typeof createRedisClient>> | null = null;

  const testConfig = new RedisConfigImpl(
    process.env.REDIS_HOST || 'localhost',
    parseInt(process.env.REDIS_PORT || '6379', 10),
    process.env.REDIS_PASSWORD || '',
    parseInt(process.env.REDIS_DB || '1', 10)
  );

  afterEach(async () => {
    if (redis) {
      await closeRedis(redis);
      redis = null;
    }
  });

  it('should connect to Redis successfully', async () => {
    redis = await createRedisClient(testConfig);

    expect(redis).toBeDefined();
    expect(redis.status).toBe('ready');
  });

  it('should ping successfully', async () => {
    redis = await createRedisClient(testConfig);

    const result = await redis.ping();

    expect(result).toBe('PONG');
  });

  it('should set and get value', async () => {
    redis = await createRedisClient(testConfig);

    await redis.set('test:key', 'test-value');
    const value = await redis.get('test:key');

    expect(value).toBe('test-value');

    // Cleanup
    await redis.del('test:key');
  });

  it('should close connection gracefully', async () => {
    redis = await createRedisClient(testConfig);
    expect(redis.status).toBe('ready');

    await closeRedis(redis);

    // After quit(), status should be 'end' or connection should be closed
    // Wait a bit for the status to update
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(['end', 'close']).toContain(redis.status);
    redis = null; // Prevent double close in afterEach
  });

  it('should handle connection errors gracefully', async () => {
    const badConfig = new RedisConfigImpl(
      'invalid-host-that-does-not-exist',
      6379,
      '',
      0
    );

    await expect(createRedisClient(badConfig)).rejects.toThrow();
  });
});

// Unit tests
describe('Redis Infrastructure Unit', () => {
  it('should generate correct address', () => {
    const config = new RedisConfigImpl('localhost', 6379, '', 0);

    expect(config.getAddress()).toBe('localhost:6379');
  });

  it('should generate correct address with custom port', () => {
    const config = new RedisConfigImpl('redis.example.com', 6380, '', 0);

    expect(config.getAddress()).toBe('redis.example.com:6380');
  });
});
