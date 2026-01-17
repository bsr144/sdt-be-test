import { DataSource } from 'typeorm';
import { Redis } from 'ioredis';

export interface HealthCheckResult {
  status: 'healthy' | 'unhealthy';
  database: 'connected' | 'disconnected';
  redis?: 'connected' | 'disconnected';
}

export interface ReadyCheckResult {
  status: 'ready' | 'not_ready';
  database: 'connected' | 'disconnected';
  redis?: 'connected' | 'disconnected';
}

export interface LiveCheckResult {
  status: 'alive';
  uptime: number;
  timestamp: string;
}

export interface ServiceInfo {
  name: string;
  version: string;
  environment: string;
}

export interface HealthUsecase {
  check(): Promise<HealthCheckResult>;
  ready(): Promise<ReadyCheckResult>;
  live(): Promise<LiveCheckResult>;
  getInfo(): Promise<ServiceInfo>;
}

const startTime = Date.now();

class HealthUsecaseImpl implements HealthUsecase {
  constructor(
    private dataSource: DataSource,
    private redis?: Redis
  ) {}

  async check(): Promise<HealthCheckResult> {
    if (!this.dataSource.isInitialized) {
      throw new Error('Database not connected');
    }

    return {
      status: 'healthy',
      database: 'connected',
    };
  }

  async ready(): Promise<ReadyCheckResult> {
    // Check database
    if (!this.dataSource.isInitialized) {
      throw new Error('Database not connected');
    }

    try {
      await this.dataSource.query('SELECT 1 as result');
    } catch (error) {
      throw new Error('Database query failed');
    }

    // Check Redis if available
    let redisStatus: 'connected' | 'disconnected' = 'disconnected';
    if (this.redis) {
      try {
        await this.redis.ping();
        redisStatus = 'connected';
      } catch (error) {
        throw new Error('Redis not available');
      }
    }

    return {
      status: 'ready',
      database: 'connected',
      redis: this.redis ? redisStatus : undefined,
    };
  }

  async live(): Promise<LiveCheckResult> {
    return {
      status: 'alive',
      uptime: Math.floor((Date.now() - startTime) / 1000),
      timestamp: new Date().toISOString(),
    };
  }

  async getInfo(): Promise<ServiceInfo> {
    return {
      name: 'birthday-service',
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.APP_ENV || process.env.NODE_ENV || 'development',
    };
  }
}

export function newHealthUsecase(dataSource: DataSource, redis?: Redis): HealthUsecase {
  return new HealthUsecaseImpl(dataSource, redis);
}
