export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return;
  if (error instanceof ApiError) {
    return res.status(error.status).json({ error: { code: error.code, message: error.message } });
  }
  if (error?.issues && Array.isArray(error.issues)) {
    const message = error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message } });
  }
  if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON' } });
  if (error?.type === 'entity.too.large' || error?.status === 413) return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
  if (error?.code === '23505') return res.status(409).json({ error: { code: 'CONFLICT', message: 'A record with the same unique value already exists' } });
  if (error?.code === '23503') return res.status(409).json({ error: { code: 'CONFLICT', message: 'The record is still referenced by other data' } });
  if (error?.code === '23514') return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'The record violates a data constraint' } });
  console.error('Unhandled directory/notification error', error);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
}

export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
