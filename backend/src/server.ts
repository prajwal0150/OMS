import http from 'node:http';
import { app } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { logger } from './utils/logger';
import { announcementService } from './modules/announcements/announcement.service';

/** How often scheduled announcements are checked for their publish date. */
const SCHEDULE_TICK_MS = 60_000;

const startScheduler = () => {
  const timer = setInterval(() => {
    announcementService.dispatchDueNotifications().catch((error: unknown) => {
      logger.error('Scheduled announcement notifications failed', error);
    });
  }, SCHEDULE_TICK_MS);
  // Never keep the process alive just for the scheduler.
  timer.unref();
};

const server = http.createServer(app);

const start = async () => {
  try {
    // Retries are for production only. Locally and in tests a bad URI should
    // fail fast; on a hosted Atlas cluster a paused, failing-over, or still
    // provisioning cluster is normal and recoverable, so retry rather than
    // crash-loop the deploy. The defaults cover roughly five minutes, which is
    // what a brand new cluster needs before it accepts writes.
    await connectDatabase(env.MONGODB_URI, {
      retries: env.isProduction ? env.DB_CONNECT_RETRIES : 0,
      retryDelayMs: env.DB_CONNECT_RETRY_DELAY_MS,
    });

    await connectDatabase();

    startScheduler();

    server.listen(env.PORT, () => {
      logger.info(
        `Server running on http://localhost:${env.PORT} in ${env.NODE_ENV} mode (API: ${env.API_PREFIX})`,
      );
    });
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
};

const gracefulShutdown = async (signal: string) => {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    logger.info('HTTP server closed');
    try {
      await disconnectDatabase();
      logger.info('Database connection closed');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', err);
      process.exit(1);
    }
  });

  // Force exit after 10 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason: unknown) => {
  logger.error('Unhandled Rejection at:', reason);
});

process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

void start();
