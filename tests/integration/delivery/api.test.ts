import Fastify, { FastifyInstance } from 'fastify';
import { HealthController } from '@/delivery/http/controller/health.controller';
import { UserController } from '@/delivery/http/controller/user.controller';
import { registerRoutes } from '@/delivery/http/router';

describe('API Integration Tests', () => {
  let app: FastifyInstance;
  let mockHealthUsecase: any;
  let mockUserUsecase: any;

  beforeAll(async () => {
    // Create mock usecases
    mockHealthUsecase = {
      check: jest.fn().mockResolvedValue({ status: 'healthy', database: 'connected' }),
      ready: jest.fn().mockResolvedValue({ status: 'ready', database: 'connected', redis: 'connected' }),
      live: jest.fn().mockResolvedValue({ status: 'alive', uptime: 100, timestamp: new Date().toISOString() }),
      getInfo: jest.fn().mockResolvedValue({ name: 'birthday-service', version: '1.0.0', environment: 'test' }),
    };

    mockUserUsecase = {
      create: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    // Create controllers
    const healthController = new HealthController(mockHealthUsecase);
    const userController = new UserController(mockUserUsecase);

    // Build Fastify app
    app = Fastify();
    await registerRoutes(app, { healthController, userController });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Health Endpoints', () => {
    describe('GET /api/v1/health', () => {
      it('should return healthy status', async () => {
        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/health',
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.status).toBe('healthy');
      });
    });

    describe('GET /api/v1/health/ready', () => {
      it('should return ready status', async () => {
        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/health/ready',
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.status).toBe('ready');
      });
    });

    describe('GET /api/v1/health/live', () => {
      it('should return alive status', async () => {
        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/health/live',
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.status).toBe('alive');
      });
    });

    describe('GET /api/v1/health/info', () => {
      it('should return service info', async () => {
        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/health/info',
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.name).toBe('birthday-service');
      });
    });
  });

  describe('User Endpoints', () => {
    describe('POST /api/v1/user', () => {
      it('should create user with valid input', async () => {
        mockUserUsecase.create.mockResolvedValue({
          id: '123e4567-e89b-12d3-a456-426614174000',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          birthday: new Date('1990-01-15'),
          location: 'America/New_York',
        });

        const response = await app.inject({
          method: 'POST',
          url: '/api/v1/user',
          payload: {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            birthday: '1990-01-15',
            location: 'America/New_York',
          },
        });

        expect(response.statusCode).toBe(201);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.id).toBeDefined();
        expect(body.data.firstName).toBe('John');
      });

      it('should return 400 for missing required fields', async () => {
        const response = await app.inject({
          method: 'POST',
          url: '/api/v1/user',
          payload: {
            firstName: 'John',
            // Missing other fields
          },
        });

        expect(response.statusCode).toBe(400);
      });

      it('should return 400 for invalid email format', async () => {
        const response = await app.inject({
          method: 'POST',
          url: '/api/v1/user',
          payload: {
            firstName: 'John',
            lastName: 'Doe',
            email: 'invalid-email',
            birthday: '1990-01-15',
            location: 'America/New_York',
          },
        });

        expect(response.statusCode).toBe(400);
      });

      it('should return 400 for invalid birthday format', async () => {
        const response = await app.inject({
          method: 'POST',
          url: '/api/v1/user',
          payload: {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            birthday: '15-01-1990', // Wrong format
            location: 'America/New_York',
          },
        });

        expect(response.statusCode).toBe(400);
      });
    });

    describe('GET /api/v1/user', () => {
      it('should return all users', async () => {
        mockUserUsecase.findAll.mockResolvedValue([
          { id: '1', firstName: 'John', lastName: 'Doe' },
          { id: '2', firstName: 'Jane', lastName: 'Doe' },
        ]);

        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/user',
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data).toHaveLength(2);
      });
    });

    describe('GET /api/v1/user/:id', () => {
      it('should return user by id', async () => {
        mockUserUsecase.findById.mockResolvedValue({
          id: '123e4567-e89b-12d3-a456-426614174000',
          firstName: 'John',
          lastName: 'Doe',
        });

        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/user/123e4567-e89b-12d3-a456-426614174000',
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.firstName).toBe('John');
      });

      it('should return 400 for invalid UUID', async () => {
        const response = await app.inject({
          method: 'GET',
          url: '/api/v1/user/invalid-id',
        });

        expect(response.statusCode).toBe(400);
      });
    });

    describe('PUT /api/v1/user/:id', () => {
      it('should update user', async () => {
        mockUserUsecase.update.mockResolvedValue({
          id: '123e4567-e89b-12d3-a456-426614174000',
          firstName: 'Jane',
          lastName: 'Doe',
        });

        const response = await app.inject({
          method: 'PUT',
          url: '/api/v1/user/123e4567-e89b-12d3-a456-426614174000',
          payload: {
            firstName: 'Jane',
          },
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.success).toBe(true);
        expect(body.data.firstName).toBe('Jane');
      });
    });

    describe('DELETE /api/v1/user/:id', () => {
      it('should delete user', async () => {
        mockUserUsecase.delete.mockResolvedValue(undefined);

        const response = await app.inject({
          method: 'DELETE',
          url: '/api/v1/user/123e4567-e89b-12d3-a456-426614174000',
        });

        expect(response.statusCode).toBe(204);
      });
    });
  });

  describe('Root Endpoint', () => {
    it('GET / should return service status', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('ok');
      expect(body.service).toBe('birthday-service');
    });
  });
});
