import 'reflect-metadata';
import { buildApp } from './app';
import { startServer } from './delivery/http/server';

async function main(): Promise<void> {
  try {
    const app = await buildApp();

    await startServer(app.server, {
      host: app.config.server.host,
      port: app.config.server.port,
      logger: app.logger,
    });

    const shutdown = async (signal: string): Promise<void> => {
      app.logger.info(`Received ${signal}, shutting down gracefully`);

      try {
        await app.close();
        process.exit(0);
      } catch (error) {
        app.logger.error('Error during shutdown', {
          error: error instanceof Error ? error.message : String(error),
        });
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    process.on('uncaughtException', (error) => {
      app.logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });
      shutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason) => {
      app.logger.error('Unhandled rejection', {
        reason: reason instanceof Error ? reason.message : String(reason),
      });
    });
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}

main();
