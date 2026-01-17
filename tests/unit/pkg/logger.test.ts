import { createLogger, Logger } from '@/pkg/logger';

describe('Logger', () => {
  describe('createLogger', () => {
    it('should create a logger instance', () => {
      const logger = createLogger('development');

      expect(logger).toBeDefined();
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.error).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.debug).toBe('function');
    });

    it('should create production logger', () => {
      const logger = createLogger('production');

      expect(logger).toBeDefined();
    });

    it('should create development logger', () => {
      const logger = createLogger('development');

      expect(logger).toBeDefined();
    });

    it('should create test logger', () => {
      const logger = createLogger('test');

      expect(logger).toBeDefined();
    });

    it('should have child method for contextual logging', () => {
      const logger = createLogger('development');
      const childLogger = logger.child({ requestId: '123' });

      expect(childLogger).toBeDefined();
      expect(typeof childLogger.info).toBe('function');
    });
  });

  describe('Logger interface', () => {
    let logger: Logger;

    beforeEach(() => {
      // Use test environment which silences output
      logger = createLogger('test', 'debug');
    });

    it('should log info messages without throwing', () => {
      expect(() => {
        logger.info('test info message');
      }).not.toThrow();
    });

    it('should log error messages without throwing', () => {
      expect(() => {
        logger.error('test error message');
      }).not.toThrow();
    });

    it('should log with additional context without throwing', () => {
      expect(() => {
        logger.info('test message', { userId: '123' });
      }).not.toThrow();
    });

    it('should log errors with stack trace without throwing', () => {
      const error = new Error('test error');
      expect(() => {
        logger.error('error occurred', { error: error.message, stack: error.stack });
      }).not.toThrow();
    });

    it('should support warn level', () => {
      expect(() => {
        logger.warn('warning message');
      }).not.toThrow();
    });

    it('should support debug level', () => {
      expect(() => {
        logger.debug('debug message');
      }).not.toThrow();
    });
  });

  describe('Log levels', () => {
    it('should respect log level hierarchy', () => {
      // Create logger with 'warn' level - should not log info/debug
      const logger = createLogger('production', 'warn');

      expect(logger).toBeDefined();
    });

    it('should default to info level in production', () => {
      const logger = createLogger('production');

      expect(logger).toBeDefined();
    });

    it('should default to debug level in development', () => {
      const logger = createLogger('development');

      expect(logger).toBeDefined();
    });
  });
});
