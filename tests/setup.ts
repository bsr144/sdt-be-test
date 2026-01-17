// Jest setup file
// This file runs before each test file

// Set test environment
process.env.NODE_ENV = 'test';
process.env.APP_ENV = 'test';

// Default test configuration
process.env.APP_NAME = 'birthday-service-test';
process.env.SERVER_HOST = '0.0.0.0';
process.env.SERVER_PORT = '3001';

// Default database configuration for tests
process.env.POSTGRES_HOST = 'localhost';
process.env.POSTGRES_PORT = '5432';
process.env.POSTGRES_USER = 'test';
process.env.POSTGRES_PASSWORD = 'test';
process.env.POSTGRES_DATABASE = 'birthday_service_test';

// Default Redis configuration for tests
process.env.REDIS_HOST = 'localhost';
process.env.REDIS_PORT = '6379';
process.env.REDIS_PASSWORD = '';
process.env.REDIS_DB = '1';

// Email service configuration
process.env.EMAIL_SERVICE_URL = 'https://email-service.digitalenvision.com.au/send-email';
process.env.EMAIL_MAX_RETRIES = '3';

// Increase timeout for integration tests
jest.setTimeout(10000);

// Global test utilities
beforeAll(() => {
  // Setup before all tests
});

afterAll(() => {
  // Cleanup after all tests
});
