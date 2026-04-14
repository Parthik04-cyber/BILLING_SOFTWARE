const { AppError } = require('../utils/errors');

const errorHandler = (err, req, res, next) => {
  const isJsonParseError = err instanceof SyntaxError && err?.type === 'entity.parse.failed';

  if (isJsonParseError) {
    return res.status(400).json({
      message: 'Invalid JSON payload. Please check request body format.',
      code: 'INVALID_JSON'
    });
  }

  const status = err.status || 500;
  const payload = {
    message: err.message || 'Internal server error',
    code: err.code || 'INTERNAL_ERROR'
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (process.env.NODE_ENV !== 'production' && !(err instanceof AppError)) {
    payload.details = err.stack;
  }

  console.error('Error:', err.message);
  res.status(status).json(payload);
};

module.exports = errorHandler;
