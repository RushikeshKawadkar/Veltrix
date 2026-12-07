import { ProviderError } from '../providers/baseAdapter.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ProviderError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        provider: err.provider,
        message: err.message,
        details: err.details || undefined,
      },
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE' || err?.code === 'LIMIT_FILE_COUNT') {
    return res.status(413).json({
      error: {
        code: err.code,
        message:
          err.code === 'LIMIT_FILE_COUNT'
            ? 'Too many files uploaded at once. Maximum is 10 files per message.'
            : 'Uploaded file exceeds the maximum allowed size of 15 MB.',
      },
    });
  }

  if (
    err?.code === 'INVALID_IMAGE_TYPE' ||
    err?.code === 'INVALID_IMAGE_DATA' ||
    err?.code === 'INVALID_FILE_TYPE'
  ) {
    return res.status(400).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  console.error('[Server Error]', err);
  const status = err.statusCode || err.status || 500;
  return res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected server error occurred.',
    },
  });
}
