const AppError = require('../utils/appError');

const handleJWTError = () =>
  new AppError('Invalid token. Please log in again!', 401);

const handleJWTExpiredError = () =>
  new AppError('Your token has expired! Please log in again.', 401);

const handleCastError = (err) =>
  new AppError(`Invalid ${err.path}: ${err.value}`, 400);

const handleValidationError = (err) =>
  new AppError(
    Object.values(err.errors)
      .map((e) => e.message)
      .join('. '),
    400
  );

const handleDuplicateKeyError = (err) =>
  new AppError(
    `Duplicate value for: ${Object.keys(err.keyValue || {}).join(', ')}`,
    400
  );

module.exports = (err, req, res, next) => {
  let error = err;

  // Transformer les erreurs connues en erreurs opérationnelles propres
  if (error.name === 'JsonWebTokenError') error = handleJWTError();
  if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();
  if (error.name === 'CastError') error = handleCastError(error);
  if (error.name === 'ValidationError') error = handleValidationError(error);
  if (error.code === 11000) error = handleDuplicateKeyError(error);

  // Erreur JSON mal formé envoyée par le client (express.json)
  if (error.type === 'entity.parse.failed') {
    error = new AppError('Invalid JSON body', 400);
  }

  const statusCode = error.statusCode || 500;

  // En production, on ne révèle pas le détail des bugs internes
  if (!error.isOperational && statusCode === 500) {
    console.error('ERROR', err);
    if (process.env.NODE_ENV === 'production') {
      return res
        .status(500)
        .json({ status: 'error', message: 'Something went wrong' });
    }
  }

  res.status(statusCode).json({
    status: error.status || 'error',
    message: error.message,
  });
};
