import pino, { Logger as PinoLogger } from 'pino';

export interface Logger {
  info(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  debug(message: string, context?: Record<string, unknown>): void;
  child(bindings: Record<string, unknown>): Logger;
}

class LoggerImpl implements Logger {
  private logger: PinoLogger;

  constructor(logger: PinoLogger) {
    this.logger = logger;
  }

  info(message: string, context?: Record<string, unknown>): void {
    if (context) {
      this.logger.info(context, message);
    } else {
      this.logger.info(message);
    }
  }

  error(message: string, context?: Record<string, unknown>): void {
    if (context) {
      this.logger.error(context, message);
    } else {
      this.logger.error(message);
    }
  }

  warn(message: string, context?: Record<string, unknown>): void {
    if (context) {
      this.logger.warn(context, message);
    } else {
      this.logger.warn(message);
    }
  }

  debug(message: string, context?: Record<string, unknown>): void {
    if (context) {
      this.logger.debug(context, message);
    } else {
      this.logger.debug(message);
    }
  }

  child(bindings: Record<string, unknown>): Logger {
    return new LoggerImpl(this.logger.child(bindings));
  }
}

function getDefaultLevel(environment: string): string {
  switch (environment) {
    case 'production':
      return 'info';
    case 'test':
      return 'silent';
    case 'development':
    default:
      return 'debug';
  }
}

export function createLogger(environment: string, level?: string): Logger {
  const logLevel = level || getDefaultLevel(environment);

  const isProduction = environment === 'production';
  const isTest = environment === 'test';

  const pinoOptions: pino.LoggerOptions = {
    level: logLevel,
    timestamp: pino.stdTimeFunctions.isoTime,
  };

  if (isTest) {
    pinoOptions.level = 'silent';
  }

  let logger: PinoLogger;

  if (isProduction || isTest) {
    logger = pino(pinoOptions);
  } else {

    logger = pino({
      ...pinoOptions,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    });
  }

  return new LoggerImpl(logger);
}

export function createLoggerFromConfig(config: {
  app: { environment: string };
  log: { level: string };
}): Logger {
  return createLogger(config.app.environment, config.log.level);
}
