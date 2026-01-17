import { HealthController } from '@/delivery/http/controller/health.controller';

describe('Health Controller', () => {
  let mockHealthUsecase: any;
  let controller: HealthController;
  let mockRequest: any;
  let mockReply: any;

  beforeEach(() => {
    mockHealthUsecase = {
      check: jest.fn(),
      ready: jest.fn(),
      live: jest.fn(),
      getInfo: jest.fn(),
    };
    controller = new HealthController(mockHealthUsecase);
    mockRequest = {};
    mockReply = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
  });

  describe('health', () => {
    it('should return healthy status', async () => {
      mockHealthUsecase.check.mockResolvedValue({
        status: 'healthy',
        database: 'connected',
      });

      await controller.health(mockRequest, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: {
          status: 'healthy',
          database: 'connected',
        },
      });
    });

    it('should return 503 when unhealthy', async () => {
      mockHealthUsecase.check.mockRejectedValue(new Error('Database not connected'));

      await controller.health(mockRequest, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(503);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'Service unhealthy',
        details: 'Database not connected',
      });
    });
  });

  describe('ready', () => {
    it('should return ready status', async () => {
      mockHealthUsecase.ready.mockResolvedValue({
        status: 'ready',
        database: 'connected',
        redis: 'connected',
      });

      await controller.ready(mockRequest, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: {
          status: 'ready',
          database: 'connected',
          redis: 'connected',
        },
      });
    });

    it('should return 503 when not ready', async () => {
      mockHealthUsecase.ready.mockRejectedValue(new Error('Redis not available'));

      await controller.ready(mockRequest, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(503);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: false,
        error: 'Service not ready',
        details: 'Redis not available',
      });
    });
  });

  describe('live', () => {
    it('should return alive status', async () => {
      mockHealthUsecase.live.mockResolvedValue({
        status: 'alive',
        uptime: 3600,
        timestamp: '2024-01-15T10:00:00.000Z',
      });

      await controller.live(mockRequest, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: {
          status: 'alive',
          uptime: 3600,
          timestamp: '2024-01-15T10:00:00.000Z',
        },
      });
    });
  });

  describe('info', () => {
    it('should return service info', async () => {
      mockHealthUsecase.getInfo.mockResolvedValue({
        name: 'birthday-service',
        version: '1.0.0',
        environment: 'development',
      });

      await controller.info(mockRequest, mockReply);

      expect(mockReply.status).toHaveBeenCalledWith(200);
      expect(mockReply.send).toHaveBeenCalledWith({
        success: true,
        data: {
          name: 'birthday-service',
          version: '1.0.0',
          environment: 'development',
        },
      });
    });
  });
});
