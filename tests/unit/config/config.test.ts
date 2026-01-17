import { loadConfig, Config } from '@/config';

describe('Config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    // Clear all env vars and set only required ones
    process.env = {};
    // Set minimum required env vars
    process.env.POSTGRES_HOST = 'localhost';
    process.env.POSTGRES_PORT = '5432';
    process.env.POSTGRES_USER = 'test';
    process.env.POSTGRES_PASSWORD = 'test';
    process.env.POSTGRES_DATABASE = 'test_db';
    process.env.REDIS_HOST = 'localhost';
    process.env.REDIS_PORT = '6379';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('loadConfig', () => {
    it('should load default configuration', () => {
      const config = loadConfig();

      expect(config.app.name).toBe('birthday-service');
      expect(config.app.environment).toBe('development');
      expect(config.app.version).toBe('1.0.0');
      expect(config.server.port).toBe(3000);
      expect(config.server.host).toBe('0.0.0.0');
    });

    it('should override with environment variables', () => {
      process.env.APP_NAME = 'custom-service';
      process.env.APP_ENV = 'production';
      process.env.APP_VERSION = '2.0.0';
      process.env.SERVER_PORT = '8080';
      process.env.SERVER_HOST = '127.0.0.1';

      const config = loadConfig();

      expect(config.app.name).toBe('custom-service');
      expect(config.app.environment).toBe('production');
      expect(config.app.version).toBe('2.0.0');
      expect(config.server.port).toBe(8080);
      expect(config.server.host).toBe('127.0.0.1');
    });

    it('should load PostgreSQL configuration', () => {
      process.env.POSTGRES_HOST = 'db.example.com';
      process.env.POSTGRES_PORT = '5433';
      process.env.POSTGRES_USER = 'dbuser';
      process.env.POSTGRES_PASSWORD = 'dbpass';
      process.env.POSTGRES_DATABASE = 'mydb';

      const config = loadConfig();

      expect(config.infra.postgres.host).toBe('db.example.com');
      expect(config.infra.postgres.port).toBe(5433);
      expect(config.infra.postgres.username).toBe('dbuser');
      expect(config.infra.postgres.password).toBe('dbpass');
      expect(config.infra.postgres.database).toBe('mydb');
    });

    it('should load Redis configuration', () => {
      process.env.REDIS_HOST = 'redis.example.com';
      process.env.REDIS_PORT = '6380';
      process.env.REDIS_PASSWORD = 'redispass';
      process.env.REDIS_DB = '2';

      const config = loadConfig();

      expect(config.infra.redis.host).toBe('redis.example.com');
      expect(config.infra.redis.port).toBe(6380);
      expect(config.infra.redis.password).toBe('redispass');
      expect(config.infra.redis.db).toBe(2);
    });

    it('should load email service configuration', () => {
      process.env.EMAIL_SERVICE_URL = 'https://custom-email.example.com/send';
      process.env.EMAIL_MAX_RETRIES = '10';

      const config = loadConfig();

      expect(config.email.serviceUrl).toBe('https://custom-email.example.com/send');
      expect(config.email.maxRetries).toBe(10);
    });

    it('should validate required PostgreSQL host', () => {
      delete process.env.POSTGRES_HOST;

      expect(() => loadConfig()).toThrow('POSTGRES_HOST is required');
    });

    it('should validate required PostgreSQL user', () => {
      delete process.env.POSTGRES_USER;

      expect(() => loadConfig()).toThrow('POSTGRES_USER is required');
    });

    it('should validate required PostgreSQL password', () => {
      delete process.env.POSTGRES_PASSWORD;

      expect(() => loadConfig()).toThrow('POSTGRES_PASSWORD is required');
    });

    it('should validate required PostgreSQL database', () => {
      delete process.env.POSTGRES_DATABASE;

      expect(() => loadConfig()).toThrow('POSTGRES_DATABASE is required');
    });

    it('should validate required Redis host', () => {
      delete process.env.REDIS_HOST;

      expect(() => loadConfig()).toThrow('REDIS_HOST is required');
    });
  });

  describe('Config methods', () => {
    it('should return isProduction() as true when environment is production', () => {
      process.env.APP_ENV = 'production';

      const config = loadConfig();

      expect(config.isProduction()).toBe(true);
    });

    it('should return isProduction() as false when environment is development', () => {
      process.env.APP_ENV = 'development';

      const config = loadConfig();

      expect(config.isProduction()).toBe(false);
    });

    it('should return isDevelopment() as true when environment is development', () => {
      process.env.APP_ENV = 'development';

      const config = loadConfig();

      expect(config.isDevelopment()).toBe(true);
    });

    it('should return isTest() as true when environment is test', () => {
      process.env.APP_ENV = 'test';

      const config = loadConfig();

      expect(config.isTest()).toBe(true);
    });

    it('should return getServerAddress() correctly', () => {
      process.env.SERVER_HOST = '0.0.0.0';
      process.env.SERVER_PORT = '3000';

      const config = loadConfig();

      expect(config.getServerAddress()).toBe('0.0.0.0:3000');
    });

    it('should return PostgreSQL DSN correctly', () => {
      process.env.POSTGRES_HOST = 'localhost';
      process.env.POSTGRES_PORT = '5432';
      process.env.POSTGRES_USER = 'user';
      process.env.POSTGRES_PASSWORD = 'pass';
      process.env.POSTGRES_DATABASE = 'db';

      const config = loadConfig();

      expect(config.infra.postgres.getDSN()).toBe(
        'postgresql://user:pass@localhost:5432/db'
      );
    });

    it('should return Redis address correctly', () => {
      process.env.REDIS_HOST = 'localhost';
      process.env.REDIS_PORT = '6379';

      const config = loadConfig();

      expect(config.infra.redis.getAddress()).toBe('localhost:6379');
    });
  });
});
