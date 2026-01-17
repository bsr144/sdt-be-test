import { FastifyInstance } from 'fastify';
import { HealthController } from '../controller/health.controller';
import { UserController } from '../controller/user.controller';
import { healthRoutes } from './health.routes';
import { userRoutes } from './user.routes';

export interface RouterDependencies {
  healthController: HealthController;
  userController: UserController;
}

export async function registerRoutes(
  fastify: FastifyInstance,
  deps: RouterDependencies
): Promise<void> {
  await fastify.register(
    async (api) => {
      await api.register(
        async (health) => {
          await healthRoutes(health, deps.healthController);
        },
        { prefix: '/health' }
      );

      await api.register(
        async (user) => {
          await userRoutes(user, deps.userController);
        },
        { prefix: '/user' }
      );
    },
    { prefix: '/api/v1' }
  );

  fastify.get('/', async (_request, reply) => {
    return reply.send({ status: 'ok', service: 'birthday-service' });
  });
}
