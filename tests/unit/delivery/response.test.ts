import {
  successResponse,
  errorResponse,
  successWithMessage,
  createdResponse,
  noContentResponse,
  paginatedResponse,
} from '@/delivery/http/controller/response';

describe('Response Helpers', () => {
  let mockReply: any;

  beforeEach(() => {
    mockReply = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
  });

  describe('successResponse', () => {
    it('should format success response with data', () => {
      const data = { id: '123', name: 'John' };

      successResponse(mockReply, data);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: { id: '123', name: 'John' },
      });
    });

    it('should allow custom status code', () => {
      successResponse(mockReply, { id: '123' }, 201);

      expect(mockReply.status).toHaveBeenCalledWith(201);
    });

    it('should handle null data', () => {
      successResponse(mockReply, null);

      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: null,
      });
    });

    it('should handle array data', () => {
      const data = [{ id: '1' }, { id: '2' }];

      successResponse(mockReply, data);

      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: [{ id: '1' }, { id: '2' }],
      });
    });
  });

  describe('errorResponse', () => {
    it('should format error response', () => {
      errorResponse(mockReply, 400, 'Invalid input');

      expect(mockReply.status).toHaveBeenCalledWith(400);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'Invalid input',
      });
    });

    it('should handle 404 error', () => {
      errorResponse(mockReply, 404, 'User not found');

      expect(mockReply.status).toHaveBeenCalledWith(404);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'User not found',
      });
    });

    it('should handle 500 error', () => {
      errorResponse(mockReply, 500, 'Internal server error');

      expect(mockReply.status).toHaveBeenCalledWith(500);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'Internal server error',
      });
    });

    it('should include details if provided', () => {
      errorResponse(mockReply, 400, 'Validation failed', {
        field: 'email',
        message: 'Invalid email format',
      });

      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'Validation failed',
        details: {
          field: 'email',
          message: 'Invalid email format',
        },
      });
    });
  });

  describe('successWithMessage', () => {
    it('should format success with message', () => {
      successWithMessage(mockReply, 'User created successfully', { id: '123' });

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        message: 'User created successfully',
        data: { id: '123' },
      });
    });

    it('should allow custom status code', () => {
      successWithMessage(mockReply, 'Created', { id: '123' }, 201);

      expect(mockReply.status).toHaveBeenCalledWith(201);
    });
  });

  describe('createdResponse', () => {
    it('should return 201 status', () => {
      createdResponse(mockReply, { id: '123' });

      expect(mockReply.status).toHaveBeenCalledWith(201);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: { id: '123' },
      });
    });
  });

  describe('noContentResponse', () => {
    it('should return 204 status with no body', () => {
      noContentResponse(mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(204);
      expect(mockReply.send).toHaveBeenCalled();
    });
  });

  describe('paginatedResponse', () => {
    it('should format paginated response', () => {
      const data = [{ id: '1' }, { id: '2' }];
      const pagination = {
        page: 1,
        limit: 10,
        total: 100,
        totalPages: 10,
      };

      paginatedResponse(mockReply, data, pagination);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: [{ id: '1' }, { id: '2' }],
        pagination: {
          page: 1,
          limit: 10,
          total: 100,
          totalPages: 10,
        },
      });
    });
  });
});
