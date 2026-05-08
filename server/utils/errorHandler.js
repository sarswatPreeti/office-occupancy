export function getHttpStatusCode(error) {
  const statusCode = error?.statusCode || error?.status;

  if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599) {
    return statusCode;
  }

  return 500;
}

export function createErrorPayload(error, nodeEnv = process.env.NODE_ENV) {
  const payload = {
    error: error?.message || 'Internal server error',
  };

  if (nodeEnv !== 'production' && error?.stack) {
    payload.stack = error.stack;
  }

  return payload;
}

export function globalErrorHandler(error, req, res, next) {
  const statusCode = getHttpStatusCode(error);

  res.status(statusCode).json(createErrorPayload(error));
}
