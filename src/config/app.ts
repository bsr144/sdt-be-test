export interface AppConfig {
  name: string;
  environment: string;
  version: string;
}

export interface ServerConfig {
  host: string;
  port: number;
  readTimeout: number;
  writeTimeout: number;
}

export interface LogConfig {
  level: string;
}
