import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../../pkg/errors';
import { Logger } from '../../../pkg/logger';

export function createErrorHandler(logger?: Logger) {
  return function errorHandler(
    error: FastifyError,
    _request: FastifyRequest,
    reply: FastifyReply
  ): void {
    logger?.error('Request error', {
      error: error.message,
      stack: error.stack,
      statusCode: error.statusCode,
    });

    if (error.validation) {
      reply.status(400).send({
        success: false,
        error: 'Validation failed',
        details: error.validation,
      });
      return;
    }

    if (error instanceof AppError) {
      reply.status(error.statusCode).send({
        success: false,
        error: error.message,
      });
      return;
    }

    if (error.statusCode) {
      reply.status(error.statusCode).send({
        success: false,
        error: error.message,
      });
      return;
    }

    reply.status(500).send({
      success: false,
      error: 'Internal server error',
    });
  };
}
