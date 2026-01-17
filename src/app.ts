import { FastifyInstance } from 'fastify';
import { DataSource } from 'typeorm';
import { Redis } from 'ioredis';

import { loadConfig, Config } from './config';
import { createLogger, Logger } from './pkg/logger';
import { createDataSource } from './infrastructure/postgres';
import { createRedisClient } from './infrastructure/redis';

import { User } from './entity/user.entity';
import { BirthdayMessage } from './entity/birthday_message.entity';

import { PostgresUserRepository } from './impl/postgres/user.repository';
import { PostgresBirthdayMessageRepository } from './impl/postgres/birthday_message.repository';
import { RedisLockManager } from './impl/redis/lock';

import { newHealthUsecase } from './usecase/health';
import { newUserUsecase } from './usecase/user';
import { newEmailService, FetchHttpClient } from './usecase/email';
import { newBirthdayUsecase } from './usecase/birthday';

import { HealthController, UserController } from './delivery/http/controller';
import { createServer } from './delivery/http/server';

export interface AppOptions {
  testing?: boolean;
}

export interface App {
  server: FastifyInstance;
  dataSource: DataSource;
  redis?: Redis;
  logger: Logger;
  config: Config;
  close: () => Promise<void>;
}

export async function buildApp(options: AppOptions = {}): Promise<App> {
  const config = loadConfig();

  const logger = createLogger(config.app.environment);
  logger.info('Starting application', {
    name: config.app.name,
    environment: config.app.environment,
  });

  let dataSource: DataSource;
  try {
    dataSource = await createDataSource(
      config.infra.postgres,
      logger,
      [User, BirthdayMessage]
    );
  } catch (error) {
    logger.error('Failed to connect to database', {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }

  let redis: Redis | undefined;
  if (!options.testing) {
    try {
      redis = await createRedisClient(config.infra.redis, logger);
    } catch (error) {
      logger.warn('Failed to connect to Redis, continuing without it', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const userRepo = new PostgresUserRepository(dataSource);
  const messageRepo = new PostgresBirthdayMessageRepository(dataSource);

  const lockManager = redis
    ? new RedisLockManager(redis)
    : createMockLockManager();

  const emailConfig = {
    baseUrl: config.email.serviceUrl,
    maxRetries: config.email.maxRetries,
    retryDelayMs: 1000,
  };
  const emailService = newEmailService(new FetchHttpClient(), emailConfig);

  const healthUsecase = newHealthUsecase(dataSource, redis);
  const birthdayUsecase = newBirthdayUsecase(
    messageRepo,
    userRepo,
    emailService,
    lockManager,
    logger
  );
  const userUsecase = newUserUsecase(userRepo, messageRepo, birthdayUsecase);

  const healthController = new HealthController(healthUsecase);
  const userController = new UserController(userUsecase);

  const server = await createServer({
    config: {
      host: config.server.host,
      port: config.server.port,
      logger,
      enableCors: true,
      enableRateLimit: !options.testing,
    },
    healthController,
    userController,
  });

  const close = async (): Promise<void> => {
    logger.info('Shutting down application');

    try {
      await server.close();
      logger.info('Server closed');
    } catch (error) {
      logger.error('Error closing server', {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    if (redis) {
      try {
        await redis.quit();
        logger.info('Redis connection closed');
      } catch (error) {
        logger.error('Error closing Redis', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    try {
      await dataSource.destroy();
      logger.info('Database connection closed');
    } catch (error) {
      logger.error('Error closing database', {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    logger.info('Application shutdown complete');
  };

  return {
    server,
    dataSource,
    redis,
    logger,
    config,
    close,
  };
}

function createMockLockManager() {
  return {
    acquire: async () => ({
      release: async () => true,
    }),
  };
}
