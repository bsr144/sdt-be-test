import Redis from 'ioredis';
import { RedisConfig } from '../config/infra';
import { Logger } from '../pkg/logger';

export async function createRedisClient(
  config: RedisConfig,
  logger?: Logger
): Promise<Redis> {
  const client = new Redis({
    host: config.host,
    port: config.port,
    password: config.password || undefined,
    db: config.db,
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 100, 3000);
      return delay;
    },
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    connectTimeout: 10000,
    lazyConnect: false,
  });

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      client.disconnect();
      reject(new Error('Redis connection timeout'));
    }, 10000);

    client.on('ready', () => {
      clearTimeout(timeout);
      logger?.info('Successfully connected to Redis', {
        host: config.host,
        port: config.port,
        db: config.db,
      });
      resolve(client);
    });

    client.on('error', (error) => {
      clearTimeout(timeout);
      logger?.error('Redis connection error', {
        host: config.host,
        port: config.port,
        error: error.message,
      });
      if (client.status !== 'ready') {
        client.disconnect();
        reject(error);
      }
    });
  });
}

export async function closeRedis(
  client: Redis,
  logger?: Logger
): Promise<void> {
  if (client.status !== 'end') {
    await client.quit();
    logger?.info('Redis connection closed');
  }
}

export async function healthCheck(client: Redis): Promise<boolean> {
  try {
    const result = await client.ping();
    return result === 'PONG';
  } catch {
    return false;
  }
}
