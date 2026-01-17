import { UserController } from '@/delivery/http/controller/user.controller';
import { ValidationError, NotFoundError, ConflictError } from '@/pkg/errors';

describe('User Controller', () => {
  let mockUserUsecase: any;
  let controller: UserController;
  let mockReply: any;

  beforeEach(() => {
    mockUserUsecase = {
      create: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    controller = new UserController(mockUserUsecase);
    mockReply = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
  });

  describe('create', () => {
    it('should create user with valid input', async () => {
      const mockRequest = {
        body: {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          birthday: '1990-01-15',
          location: 'America/New_York',
        },
      };
      mockUserUsecase.create.mockResolvedValue({
        id: '123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        birthday: new Date('1990-01-15'),
        location: 'America/New_York',
      });

      await controller.create(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(201);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: expect.objectContaining({
          id: '123',
          firstName: 'John',
        }),
      });
    });

    it('should return 400 for validation error', async () => {
      const mockRequest = {
        body: {
          firstName: '',
          lastName: 'Doe',
          email: 'john@example.com',
          birthday: '1990-01-15',
          location: 'America/New_York',
        },
      };
      mockUserUsecase.create.mockRejectedValue(
        new ValidationError('First name is required', 'firstName')
      );

      await controller.create(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(400);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'First name is required',
        details: { field: 'firstName' },
      });
    });

    it('should return 409 for duplicate email', async () => {
      const mockRequest = {
        body: {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          birthday: '1990-01-15',
          location: 'America/New_York',
        },
      };
      mockUserUsecase.create.mockRejectedValue(
        new ConflictError('User', 'Email already exists', 'email')
      );

      await controller.create(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(409);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'Email already exists',
      });
    });
  });

  describe('findById', () => {
    it('should return user when found', async () => {
      const mockRequest = {
        params: { id: '123' },
      };
      mockUserUsecase.findById.mockResolvedValue({
        id: '123',
        firstName: 'John',
        lastName: 'Doe',
      });

      await controller.findById(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: expect.objectContaining({
          id: '123',
          firstName: 'John',
        }),
      });
    });

    it('should return 404 when user not found', async () => {
      const mockRequest = {
        params: { id: '999' },
      };
      mockUserUsecase.findById.mockRejectedValue(new NotFoundError('User', '999'));

      await controller.findById(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(404);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: "User with id '999' not found",
      });
    });
  });

  describe('findAll', () => {
    it('should return all users', async () => {
      const mockRequest = {};
      mockUserUsecase.findAll.mockResolvedValue([
        { id: '1', firstName: 'John' },
        { id: '2', firstName: 'Jane' },
      ]);

      await controller.findAll(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: [
          { id: '1', firstName: 'John' },
          { id: '2', firstName: 'Jane' },
        ],
      });
    });

    it('should return empty array when no users', async () => {
      const mockRequest = {};
      mockUserUsecase.findAll.mockResolvedValue([]);

      await controller.findAll(mockRequest as any, mockReply);

      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: [],
      });
    });
  });

  describe('update', () => {
    it('should update user', async () => {
      const mockRequest = {
        params: { id: '123' },
        body: { firstName: 'Jane' },
      };
      mockUserUsecase.update.mockResolvedValue({
        id: '123',
        firstName: 'Jane',
        lastName: 'Doe',
      });

      await controller.update(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: expect.objectContaining({
          id: '123',
          firstName: 'Jane',
        }),
      });
    });

    it('should return 404 when user not found', async () => {
      const mockRequest = {
        params: { id: '999' },
        body: { firstName: 'Jane' },
      };
      mockUserUsecase.update.mockRejectedValue(new NotFoundError('User', '999'));

      await controller.update(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 for validation error', async () => {
      const mockRequest = {
        params: { id: '123' },
        body: { email: 'invalid-email' },
      };
      mockUserUsecase.update.mockRejectedValue(
        new ValidationError('Invalid email format', 'email')
      );

      await controller.update(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(400);
    });
  });

  describe('delete', () => {
    it('should delete user', async () => {
      const mockRequest = {
        params: { id: '123' },
      };
      mockUserUsecase.delete.mockResolvedValue(undefined);

      await controller.delete(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(204);
      expect(mockReply.send).toHaveBeenCalled();
    });

    it('should return 404 when user not found', async () => {
      const mockRequest = {
        params: { id: '999' },
      };
      mockUserUsecase.delete.mockRejectedValue(new NotFoundError('User', '999'));

      await controller.delete(mockRequest as any, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(404);
    });
  });
});
