import Redis from 'ioredis';

export class RedisCache {
  constructor(private readonly redis: Redis) {}

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const serialized = JSON.stringify(value);
    await this.redis.setex(key, ttlSeconds, serialized);
  }

  async get<T>(key: string): Promise<T | null> {
    const value = await this.redis.get(key);
    if (value === null) {
      return null;
    }
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.redis.exists(key);
    return result === 1;
  }

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    compute: () => Promise<T>
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await compute();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    if (keys.length === 0) {
      return [];
    }

    const values = await this.redis.mget(...keys);
    return values.map((v) => {
      if (v === null) {
        return null;
      }
      try {
        return JSON.parse(v) as T;
      } catch {
        return null;
      }
    });
  }

  async mset<T>(
    items: Array<{ key: string; value: T }>,
    ttlSeconds: number
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }

    const pipeline = this.redis.pipeline();
    for (const item of items) {
      const serialized = JSON.stringify(item.value);
      pipeline.setex(item.key, ttlSeconds, serialized);
    }
    await pipeline.exec();
  }

  async increment(key: string, amount = 1): Promise<number> {
    if (amount === 1) {
      return this.redis.incr(key);
    }
    return this.redis.incrby(key, amount);
  }

  async decrement(key: string, amount = 1): Promise<number> {
    if (amount === 1) {
      return this.redis.decr(key);
    }
    return this.redis.decrby(key, amount);
  }

  async expire(key: string, ttlSeconds: number): Promise<boolean> {
    const result = await this.redis.expire(key, ttlSeconds);
    return result === 1;
  }

  async ttl(key: string): Promise<number> {
    return this.redis.ttl(key);
  }
}
