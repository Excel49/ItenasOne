import { timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { ApiError } from './errors.js';

export function requireInternalKey(req, res, next) {
  const provided = req.get('X-Internal-Key') ?? '';
  const expected = config.internalKey;
  if (provided.length !== expected.length || !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Internal service authentication required' } });
  }
  next();
}

export function requireUser(req, _res, next) {
  const id = req.get('X-User-Id');
  const role = req.get('X-User-Role');
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || !['MHS', 'DSN', 'PTG', 'ADM'].includes(role ?? '')) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'A valid user session is required'));
  }
  req.user = { id, role, unitId: req.get('X-User-Unit-Id') ?? null };
  next();
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'ADM') return next(new ApiError(403, 'FORBIDDEN', 'Your role cannot perform this operation'));
  next();
}
