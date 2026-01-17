import { FastifyRequest, FastifyReply } from 'fastify';
import { HealthUsecase } from '../../../usecase/health';
import { successResponse, errorResponse } from './response';

export class HealthController {
  constructor(private healthUsecase: HealthUsecase) {}

  async health(_request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const result = await this.healthUsecase.check();
      successResponse(reply, result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      errorResponse(reply, 503, 'Service unhealthy', message);
    }
  }

  async ready(_request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const result = await this.healthUsecase.ready();
      successResponse(reply, result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      errorResponse(reply, 503, 'Service not ready', message);
    }
  }

  async live(_request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const result = await this.healthUsecase.live();
    successResponse(reply, result);
  }

  async info(_request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const result = await this.healthUsecase.getInfo();
    successResponse(reply, result);
  }
}
