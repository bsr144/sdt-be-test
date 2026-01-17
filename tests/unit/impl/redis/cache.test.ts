import Redis from 'ioredis-mock';
import { RedisCache } from '@/impl/redis/cache';

describe('RedisCache', () => {
  let redis: InstanceType<typeof Redis>;
  let cache: RedisCache;

  beforeEach(() => {
    redis = new Redis();
    cache = new RedisCache(redis as any);
  });

  afterEach(async () => {
    await redis.flushall();
  });

  describe('set and get', () => {
    it('should set and get string value', async () => {
      await cache.set('key1', 'value1', 60);
      const result = await cache.get<string>('key1');

      expect(result).toBe('value1');
    });

    it('should set and get object value with JSON serialization', async () => {
      const data = { name: 'John', age: 30, active: true };

      await cache.set('user:1', data, 60);
      const result = await cache.get<typeof data>('user:1');

      expect(result).toEqual(data);
    });

    it('should set and get array value', async () => {
      const data = [1, 2, 3, 'test', { nested: true }];

      await cache.set('list:1', data, 60);
      const result = await cache.get<typeof data>('list:1');

      expect(result).toEqual(data);
    });

    it('should return null for cache miss', async () => {
      const result = await cache.get('nonexistent');

      expect(result).toBeNull();
    });

    it('should handle null value', async () => {
      await cache.set('null:key', null, 60);
      const result = await cache.get('null:key');

      expect(result).toBeNull();
    });
  });

  describe('delete', () => {
    it('should delete existing key', async () => {
      await cache.set('key1', 'value1', 60);
      await cache.delete('key1');

      const result = await cache.get('key1');
      expect(result).toBeNull();
    });

    it('should not throw when deleting non-existent key', async () => {
      await expect(cache.delete('nonexistent')).resolves.not.toThrow();
    });
  });

  describe('exists', () => {
    it('should return true for existing key', async () => {
      await cache.set('key1', 'value1', 60);

      const exists = await cache.exists('key1');

      expect(exists).toBe(true);
    });

    it('should return false for non-existent key', async () => {
      const exists = await cache.exists('nonexistent');

      expect(exists).toBe(false);
    });
  });

  describe('getOrSet', () => {
    it('should return cached value if exists', async () => {
      await cache.set('cached:1', { cached: true }, 60);
      let computeCount = 0;

      const result = await cache.getOrSet('cached:1', 60, async () => {
        computeCount++;
        return { computed: true };
      });

      expect(result).toEqual({ cached: true });
      expect(computeCount).toBe(0);
    });

    it('should compute and cache value if not exists', async () => {
      let computeCount = 0;

      const result = await cache.getOrSet('new:1', 60, async () => {
        computeCount++;
        return { computed: true };
      });

      expect(result).toEqual({ computed: true });
      expect(computeCount).toBe(1);

      // Verify it's cached
      const cached = await cache.get('new:1');
      expect(cached).toEqual({ computed: true });
    });

    it('should not cache if compute function throws', async () => {
      await expect(
        cache.getOrSet('error:1', 60, async () => {
          throw new Error('Compute failed');
        })
      ).rejects.toThrow('Compute failed');

      const exists = await cache.exists('error:1');
      expect(exists).toBe(false);
    });
  });

  describe('setWithTTL', () => {
    it('should set value with TTL in seconds', async () => {
      await cache.set('ttl:key', 'value', 10);

      const ttl = await redis.ttl('ttl:key');
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(10);
    });
  });

  describe('mget and mset', () => {
    it('should get multiple values', async () => {
      await cache.set('multi:1', 'value1', 60);
      await cache.set('multi:2', 'value2', 60);
      await cache.set('multi:3', 'value3', 60);

      const results = await cache.mget<string>(['multi:1', 'multi:2', 'multi:3']);

      expect(results).toEqual(['value1', 'value2', 'value3']);
    });

    it('should return null for missing keys in mget', async () => {
      await cache.set('multi:1', 'value1', 60);

      const results = await cache.mget<string>(['multi:1', 'missing', 'multi:3']);

      expect(results[0]).toBe('value1');
      expect(results[1]).toBeNull();
      expect(results[2]).toBeNull();
    });

    it('should set multiple values', async () => {
      await cache.mset(
        [
          { key: 'batch:1', value: 'v1' },
          { key: 'batch:2', value: 'v2' },
          { key: 'batch:3', value: 'v3' },
        ],
        60
      );

      const results = await cache.mget<string>(['batch:1', 'batch:2', 'batch:3']);
      expect(results).toEqual(['v1', 'v2', 'v3']);
    });
  });

  describe('increment and decrement', () => {
    it('should increment value', async () => {
      await cache.set('counter', 10, 60);

      const result = await cache.increment('counter');

      expect(result).toBe(11);
    });

    it('should increment by specified amount', async () => {
      await cache.set('counter', 10, 60);

      const result = await cache.increment('counter', 5);

      expect(result).toBe(15);
    });

    it('should create key with value 1 if not exists', async () => {
      const result = await cache.increment('new:counter');

      expect(result).toBe(1);
    });

    it('should decrement value', async () => {
      await cache.set('counter', 10, 60);

      const result = await cache.decrement('counter');

      expect(result).toBe(9);
    });
  });
});
