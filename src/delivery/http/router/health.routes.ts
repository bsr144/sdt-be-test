import { FastifyInstance } from 'fastify';
import { HealthController } from '../controller/health.controller';

export async function healthRoutes(
  fastify: FastifyInstance,
  controller: HealthController
): Promise<void> {
  fastify.get('/', async (request, reply) => {
    await controller.health(request, reply);
  });

  fastify.get('/ready', async (request, reply) => {
    await controller.ready(request, reply);
  });

  fastify.get('/live', async (request, reply) => {
    await controller.live(request, reply);
  });

  fastify.get('/info', async (request, reply) => {
    await controller.info(request, reply);
  });
}
