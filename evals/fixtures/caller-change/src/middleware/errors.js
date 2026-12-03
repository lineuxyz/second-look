// Express error handler: known errors keep their status, anything else is a 500.
function errorHandler(err, req, res, next) {
  const status = err.status ?? 500;
  res.status(status).json({ error: status === 500 ? 'internal error' : err.message });
}

module.exports = { errorHandler };
