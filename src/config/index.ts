import * as dotenv from 'dotenv';
import { AppConfig, ServerConfig, LogConfig } from './app';
import {
  InfraConfig,
  PostgresConfig,
  PostgresConfigImpl,
  RedisConfig,
  RedisConfigImpl,
  EmailConfig,
} from './infra';


dotenv.config();

export class Config {
  public readonly app: AppConfig;
  public readonly server: ServerConfig;
  public readonly infra: InfraConfig;
  public readonly email: EmailConfig;
  public readonly log: LogConfig;

  constructor(
    app: AppConfig,
    server: ServerConfig,
    infra: InfraConfig,
    email: EmailConfig,
    log: LogConfig
  ) {
    this.app = app;
    this.server = server;
    this.infra = infra;
    this.email = email;
    this.log = log;
  }

  isProduction(): boolean {
    return this.app.environment === 'production';
  }

  isDevelopment(): boolean {
    return this.app.environment === 'development';
  }

  isTest(): boolean {
    return this.app.environment === 'test';
  }

  getServerAddress(): string {
    return `${this.server.host}:${this.server.port}`;
  }
}

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key];
  if (value !== undefined && value !== '') {
    return value;
  }
  if (defaultValue !== undefined) {
    return defaultValue;
  }
  return '';
}

function getEnvInt(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (value !== undefined && value !== '') {
    const parsed = parseInt(value, 10);
    if (!isNaN(parsed)) {
      return parsed;
    }
  }
  return defaultValue;
}

function validate(config: {
  postgres: { host: string; user: string; password: string; database: string };
  redis: { host: string };
}): void {
  // PostgreSQL validation
  if (!config.postgres.host) {
    throw new Error('POSTGRES_HOST is required');
  }
  if (!config.postgres.user) {
    throw new Error('POSTGRES_USER is required');
  }
  if (!config.postgres.password) {
    throw new Error('POSTGRES_PASSWORD is required');
  }
  if (!config.postgres.database) {
    throw new Error('POSTGRES_DATABASE is required');
  }

  // Redis validation
  if (!config.redis.host) {
    throw new Error('REDIS_HOST is required');
  }
}

export function loadConfig(): Config {
  // Read raw values from environment
  const rawConfig = {
    postgres: {
      host: getEnv('POSTGRES_HOST'),
      user: getEnv('POSTGRES_USER'),
      password: getEnv('POSTGRES_PASSWORD'),
      database: getEnv('POSTGRES_DATABASE'),
    },
    redis: {
      host: getEnv('REDIS_HOST'),
    },
  };

  // Validate required fields
  validate(rawConfig);

  // Build app configuration
  const appConfig: AppConfig = {
    name: getEnv('APP_NAME', 'birthday-service'),
    environment: getEnv('APP_ENV', 'development'),
    version: getEnv('APP_VERSION', '1.0.0'),
  };

  // Build server configuration
  const serverConfig: ServerConfig = {
    host: getEnv('SERVER_HOST', '0.0.0.0'),
    port: getEnvInt('SERVER_PORT', 3000),
    readTimeout: getEnvInt('SERVER_READ_TIMEOUT', 30000),
    writeTimeout: getEnvInt('SERVER_WRITE_TIMEOUT', 30000),
  };

  // Build PostgreSQL configuration
  const postgresConfig: PostgresConfig = new PostgresConfigImpl(
    getEnv('POSTGRES_HOST', 'localhost'),
    getEnvInt('POSTGRES_PORT', 5432),
    getEnv('POSTGRES_USER', 'postgres'),
    getEnv('POSTGRES_PASSWORD', ''),
    getEnv('POSTGRES_DATABASE', 'birthday_service')
  );

  // Build Redis configuration
  const redisConfig: RedisConfig = new RedisConfigImpl(
    getEnv('REDIS_HOST', 'localhost'),
    getEnvInt('REDIS_PORT', 6379),
    getEnv('REDIS_PASSWORD', ''),
    getEnvInt('REDIS_DB', 0)
  );

  // Build infrastructure configuration
  const infraConfig: InfraConfig = {
    postgres: postgresConfig,
    redis: redisConfig,
  };

  // Build email configuration
  const emailConfig: EmailConfig = {
    serviceUrl: getEnv(
      'EMAIL_SERVICE_URL',
      'https://email-service.digitalenvision.com.au/send-email'
    ),
    maxRetries: getEnvInt('EMAIL_MAX_RETRIES', 5),
  };

  // Build log configuration
  const logConfig: LogConfig = {
    level: getEnv('LOG_LEVEL', 'info'),
  };

  return new Config(appConfig, serverConfig, infraConfig, emailConfig, logConfig);
}

// Re-export types
export { AppConfig, ServerConfig, LogConfig } from './app';
export {
  InfraConfig,
  PostgresConfig,
  RedisConfig,
  EmailConfig,
} from './infra';
