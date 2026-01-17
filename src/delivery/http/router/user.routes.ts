import { FastifyInstance } from 'fastify';
import { UserController } from '../controller/user.controller';

const createUserSchema = {
  body: {
    type: 'object',
    required: ['firstName', 'lastName', 'email', 'birthday', 'location'],
    properties: {
      firstName: { type: 'string', minLength: 1, maxLength: 100 },
      lastName: { type: 'string', minLength: 1, maxLength: 100 },
      email: { type: 'string', format: 'email', maxLength: 255 },
      birthday: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      location: { type: 'string', minLength: 1, maxLength: 100 },
    },
  },
};

const updateUserSchema = {
  body: {
    type: 'object',
    properties: {
      firstName: { type: 'string', minLength: 1, maxLength: 100 },
      lastName: { type: 'string', minLength: 1, maxLength: 100 },
      email: { type: 'string', format: 'email', maxLength: 255 },
      birthday: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      location: { type: 'string', minLength: 1, maxLength: 100 },
    },
  },
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid' },
    },
  },
};

const userParamsSchema = {
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid' },
    },
  },
};

export async function userRoutes(
  fastify: FastifyInstance,
  controller: UserController
): Promise<void> {
  fastify.post('/', { schema: createUserSchema }, async (request, reply) => {
    await controller.create(request as any, reply);
  });

  fastify.get('/', async (request, reply) => {
    await controller.findAll(request, reply);
  });

  fastify.get('/:id', { schema: userParamsSchema }, async (request, reply) => {
    await controller.findById(request as any, reply);
  });

  fastify.put('/:id', { schema: updateUserSchema }, async (request, reply) => {
    await controller.update(request as any, reply);
  });

  fastify.delete('/:id', { schema: userParamsSchema }, async (request, reply) => {
    await controller.delete(request as any, reply);
  });
}
