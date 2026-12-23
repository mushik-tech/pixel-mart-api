import type { ErrorRequestHandler } from 'express';

import { HttpError } from '../shared/errors/http-error.ts';

interface BodyParserError {
  type?: unknown;
  status?: unknown;
}

function isMalformedJsonError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as BodyParserError;
  return candidate.type === 'entity.parse.failed' && candidate.status === 400;
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  if (isMalformedJsonError(error)) {
    response.status(400).json({
      success: false,
      message: 'Invalid JSON body',
    });
    return;
  }

  // Log only the error name so request data and configuration secrets are not leaked.
  console.error(`Unhandled error: ${error instanceof Error ? error.name : 'UnknownError'}`);
  response.status(500).json({
    success: false,
    message: 'Internal server error',
  });
};
