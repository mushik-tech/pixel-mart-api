import { Router } from 'express';

export const apiRouter: Router = Router();

apiRouter.get('/health', (_request, response) => {
  response.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});
