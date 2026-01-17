import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { Logger } from '../../pkg/logger';
import { createErrorHandler } from './middleware/error_handler';
import { registerRoutes, RouterDependencies } from './router';

export interface ServerConfig {
  host: string;
  port: number;
  logger?: Logger;
  enableCors?: boolean;
  enableRateLimit?: boolean;
  rateLimitMax?: number;
  rateLimitTimeWindow?: string;
}

export interface ServerDependencies extends RouterDependencies {
  config: ServerConfig;
}

export async function createServer(deps: ServerDependencies): Promise<FastifyInstance> {
  const { config } = deps;

  const fastify = Fastify({
    logger: false,
    trustProxy: true,
  });

  if (config.enableCors !== false) {
    await fastify.register(cors, {
      origin: true,
      credentials: true,
    });
  }

  if (config.enableRateLimit !== false) {
    await fastify.register(rateLimit, {
      max: config.rateLimitMax || 100,
      timeWindow: config.rateLimitTimeWindow || '1 minute',
    });
  }

  fastify.setErrorHandler(createErrorHandler(config.logger));

  await registerRoutes(fastify, {
    healthController: deps.healthController,
    userController: deps.userController,
  });

  return fastify;
}

export async function startServer(
  fastify: FastifyInstance,
  config: ServerConfig
): Promise<void> {
  try {
    await fastify.listen({
      host: config.host,
      port: config.port,
    });

    config.logger?.info('Server started', {
      host: config.host,
      port: config.port,
      address: `http://${config.host}:${config.port}`,
    });
  } catch (error) {
    config.logger?.error('Failed to start server', {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function stopServer(
  fastify: FastifyInstance,
  logger?: Logger
): Promise<void> {
  try {
    await fastify.close();
    logger?.info('Server stopped');
  } catch (error) {
    logger?.error('Error stopping server', {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
