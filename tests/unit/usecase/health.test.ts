import { HealthUsecase, newHealthUsecase } from '@/usecase/health';

describe('Health Usecase', () => {
  describe('check', () => {
    it('should return healthy when database is connected', async () => {
      const mockDataSource = {
        isInitialized: true,
      };

      const usecase = newHealthUsecase(mockDataSource as any);
      const result = await usecase.check();

      expect(result.status).toBe('healthy');
      expect(result.database).toBe('connected');
    });

    it('should throw when database is not connected', async () => {
      const mockDataSource = {
        isInitialized: false,
      };

      const usecase = newHealthUsecase(mockDataSource as any);

      await expect(usecase.check()).rejects.toThrow('Database not connected');
    });
  });

  describe('ready', () => {
    it('should return ready when all services are available', async () => {
      const mockDataSource = {
        isInitialized: true,
        query: jest.fn().mockResolvedValue([{ result: 1 }]),
      };
      const mockRedis = {
        status: 'ready',
        ping: jest.fn().mockResolvedValue('PONG'),
      };

      const usecase = newHealthUsecase(mockDataSource as any, mockRedis as any);
      const result = await usecase.ready();

      expect(result.status).toBe('ready');
      expect(result.database).toBe('connected');
      expect(result.redis).toBe('connected');
    });

    it('should throw when database query fails', async () => {
      const mockDataSource = {
        isInitialized: true,
        query: jest.fn().mockRejectedValue(new Error('Query failed')),
      };

      const usecase = newHealthUsecase(mockDataSource as any);

      await expect(usecase.ready()).rejects.toThrow();
    });

    it('should throw when Redis is not available', async () => {
      const mockDataSource = {
        isInitialized: true,
        query: jest.fn().mockResolvedValue([{ result: 1 }]),
      };
      const mockRedis = {
        status: 'end',
        ping: jest.fn().mockRejectedValue(new Error('Redis not available')),
      };

      const usecase = newHealthUsecase(mockDataSource as any, mockRedis as any);

      await expect(usecase.ready()).rejects.toThrow();
    });
  });

  describe('live', () => {
    it('should return alive status', async () => {
      const mockDataSource = { isInitialized: true };

      const usecase = newHealthUsecase(mockDataSource as any);
      const result = await usecase.live();

      expect(result.status).toBe('alive');
    });

    it('should include uptime information', async () => {
      const mockDataSource = { isInitialized: true };

      const usecase = newHealthUsecase(mockDataSource as any);
      const result = await usecase.live();

      expect(result.uptime).toBeDefined();
      expect(typeof result.uptime).toBe('number');
    });

    it('should include timestamp', async () => {
      const mockDataSource = { isInitialized: true };

      const usecase = newHealthUsecase(mockDataSource as any);
      const result = await usecase.live();

      expect(result.timestamp).toBeDefined();
    });
  });

  describe('getInfo', () => {
    it('should return service information', async () => {
      const mockDataSource = { isInitialized: true };

      const usecase = newHealthUsecase(mockDataSource as any);
      const result = await usecase.getInfo();

      expect(result.name).toBe('birthday-service');
      expect(result.version).toBeDefined();
      expect(result.environment).toBeDefined();
    });
  });
});
