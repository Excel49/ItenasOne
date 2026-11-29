import type { NextFunction, Request, Response } from 'express';
import type { JwtService } from '@nestjs/jwt';

type UserRole = 'MHS' | 'DSN' | 'PTG' | 'ADM';
type AccessClaims = { sub: string; role: UserRole; unit_id?: string | null; token_use: string };

const services = [
  { prefix: '/auth', env: 'AUTH_SERVICE_URL', fallback: 'http://auth-user:3001', strip: '' },
  { prefix: '/complaints', env: 'COMPLAINT_SERVICE_URL', fallback: 'http://complaint-ticket:8001', strip: '' },
  { prefix: '/lost-found', env: 'LOST_FOUND_SERVICE_URL', fallback: 'http://lost-found:8002', strip: '/lost-found' },
  { prefix: '/directory', env: 'DIRECTORY_NOTIFICATION_SERVICE_URL', fallback: 'http://directory-notification:3002', strip: '' },
  { prefix: '/notifications', env: 'DIRECTORY_NOTIFICATION_SERVICE_URL', fallback: 'http://directory-notification:3002', strip: '' },
] as const;

const publicRules: Array<{ method: string; pattern: RegExp }> = [
  { method: 'POST', pattern: /^\/auth\/(register|login|refresh)$/ },
  { method: 'GET', pattern: /^\/directory\/(units|facilities)(?:\/[0-9a-f-]{36}(?:\/guides)?)?$/i },
  { method: 'GET', pattern: /^\/complaints\/(categories|track\/[A-Za-z0-9_-]{16,128})$/ },
  { method: 'GET', pattern: /^\/lost-found\/items(?:\/(?:track\/[A-Za-z0-9_-]{16,128}|[0-9a-f-]{36})(?:\/guides)?)?$/i },
];

const windowMs = 60_000;
const requestCounts = new Map<string, { started: number; count: number }>();
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function responseError(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message } });
}

function resolveService(path: string) {
  const service = services.find((candidate) => path === candidate.prefix || path.startsWith(`${candidate.prefix}/`));
  if (!service) return null;
  const base = process.env[service.env] ?? service.fallback;
  const downstreamPath = service.strip ? path.slice(service.strip.length) || '/' : path;
  return { url: new URL(downstreamPath, `${base.replace(/\/$/, '')}/`).toString(), service: service.prefix };
}

function checkRateLimit(req: Request): boolean {
  const key = req.socket.remoteAddress ?? 'unknown';
  const now = Date.now();
  const state = requestCounts.get(key);
  if (!state || now - state.started >= windowMs) {
    requestCounts.set(key, { started: now, count: 1 });
    return true;
  }
  state.count += 1;
  return state.count <= 30;
}

function needsMhs(path: string, method: string): boolean {
  return (path === '/complaints' && method === 'POST') || (path === '/complaints/mine' && method === 'GET');
}

function needsAdmin(path: string, method: string): boolean {
  if (path.startsWith('/auth/admin/users')) return true;
  return ['/directory/units', '/directory/facilities'].some((base) => {
    const matching = path === base || path.startsWith(`${base}/`);
    return matching && ['POST', 'PATCH', 'DELETE'].includes(method);
  });
}

export function buildProxyMiddleware(jwt: JwtService) {
  return async (req: Request, res: Response, _next: NextFunction) => {
    const fullPath = req.originalUrl;
    const queryAt = fullPath.indexOf('?');
    const rawPath = queryAt === -1 ? fullPath : fullPath.slice(0, queryAt);
    const path = rawPath.replace(/^\/api\/v1/, '') || '/';
    const query = queryAt === -1 ? '' : fullPath.slice(queryAt);

    if (path === '/internal' || path.startsWith('/internal/')) return responseError(res, 404, 'NOT_FOUND', 'Route was not found');
    const destination = resolveService(path);
    if (!destination) return responseError(res, 404, 'NOT_FOUND', 'Route was not found');

    const isPublic = publicRules.some((rule) => rule.method === req.method && rule.pattern.test(path));
    if (isPublic && !checkRateLimit(req)) return responseError(res, 429, 'RATE_LIMITED', 'Public endpoint rate limit exceeded');

    let user: AccessClaims | undefined;
    const authorization = req.header('authorization');
    if (!isPublic || authorization) {
      if (!authorization?.startsWith('Bearer ')) return responseError(res, 401, 'UNAUTHORIZED', 'A valid bearer access token is required');
      try {
        user = await jwt.verifyAsync<AccessClaims>(authorization.slice(7), { algorithms: ['HS256'] });
      } catch {
        return responseError(res, 401, 'UNAUTHORIZED', 'Access token is invalid or expired');
      }
      if (user.token_use !== 'access' || !isUuid(user.sub) || !['MHS', 'DSN', 'PTG', 'ADM'].includes(user.role)) {
        return responseError(res, 401, 'UNAUTHORIZED', 'Access token claims are invalid');
      }
      if (needsMhs(path, req.method) && user.role !== 'MHS') return responseError(res, 403, 'FORBIDDEN', 'This operation is not enabled for your role');
      if (needsAdmin(path, req.method) && user.role !== 'ADM') return responseError(res, 403, 'FORBIDDEN', 'Administrator role is required');
    }

    const headers = new Headers();
    const contentType = req.header('content-type');
    const accept = req.header('accept');
    if (contentType) headers.set('content-type', contentType);
    if (accept) headers.set('accept', accept);
    headers.set('x-internal-key', process.env.INTERNAL_SERVICE_KEY ?? '');
    if (user) {
      headers.set('x-user-id', user.sub);
      headers.set('x-user-role', user.role);
      if (user.unit_id) headers.set('x-user-unit-id', user.unit_id);
    }

    let body: string | undefined;
    if (!['GET', 'HEAD'].includes(req.method) && req.body !== undefined && Object.keys(req.body ?? {}).length) body = JSON.stringify(req.body);
    try {
      const upstream = await fetch(`${destination.url}${query}`, {
        method: req.method,
        headers,
        body,
        signal: AbortSignal.timeout(10_000),
      });
      res.status(upstream.status);
      const upstreamType = upstream.headers.get('content-type');
      if (upstreamType) res.setHeader('content-type', upstreamType);
      if (upstream.status === 204) return res.end();
      const bytes = Buffer.from(await upstream.arrayBuffer());
      return res.send(bytes);
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      return responseError(res, timedOut ? 504 : 502, timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE', timedOut ? 'Service request timed out' : 'Service is temporarily unavailable');
    }
  };
}
