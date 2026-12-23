import cors from 'cors';
import express, { type Express } from 'express';

import { errorHandler } from '../middleware/error-handler.ts';
import { notFoundHandler } from '../middleware/not-found.ts';
import { apiRouter } from './routes/index.ts';

export interface CreateAppOptions {
  readonly clientUrl: string;
}

export function createApp({ clientUrl }: CreateAppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      // Only the configured client origin receives CORS headers.
      origin: [clientUrl],
      credentials: true,
    }),
  );
  app.use(express.json());

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
