import type { NextFunction, Request, Response } from 'express';
import type { JwtService } from '@nestjs/jwt';
import { Readable } from 'node:stream';

type UserRole = 'MHS' | 'DSN' | 'PTG' | 'ADM';
type AccessClaims = { sub: string; role: UserRole; unit_id?: string | null; sid: string; token_use: string };

const services = [
  { prefix: '/auth', env: 'AUTH_SERVICE_URL', fallback: 'http://auth-user:3001', strip: '' },
  { prefix: '/complaints', env: 'COMPLAINT_SERVICE_URL', fallback: 'http://complaint-ticket:8001', strip: '' },
  { prefix: '/lost-found', env: 'LOST_FOUND_SERVICE_URL', fallback: 'http://lost-found:8002', strip: '/lost-found' },
  { prefix: '/directory', env: 'DIRECTORY_NOTIFICATION_SERVICE_URL', fallback: 'http://directory-notification:3002', strip: '' },
  { prefix: '/notifications', env: 'DIRECTORY_NOTIFICATION_SERVICE_URL', fallback: 'http://directory-notification:3002', strip: '' },
] as const;

const publicRules: Array<{ method: string; pattern: RegExp }> = [
  { method: 'POST', pattern: /^\/auth\/(register|login|refresh)$/ },
  { method: 'GET', pattern: /^\/directory\/(units|facilities|buildings|faculties|programs|laboratories)(?:\/[0-9a-f-]{36}(?:\/guides)?)?$/i },
  { method: 'GET', pattern: /^\/complaints\/(categories|track\/[A-Za-z0-9_-]{16,128})$/ },
  { method: 'GET', pattern: /^\/lost-found\/items(?:\/(?:track\/[A-Za-z0-9_-]{16,128}|[0-9a-f-]{36})(?:\/guides)?)?$/i },
];

const roles: UserRole[] = ['MHS', 'DSN', 'PTG', 'ADM'];
const windowMs = 60_000;
const requestCounts = new Map<string, { started: number; count: number }>();
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function isSessionActive(user: AccessClaims): Promise<boolean> {
  const authBase = (process.env.AUTH_SERVICE_URL ?? 'http://auth-user:3001').replace(/\/$/, '');
  const response = await fetch(`${authBase}/auth/internal/sessions/validate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-internal-key': process.env.INTERNAL_SERVICE_KEY ?? '' },
    body: JSON.stringify({ session_id: user.sid, user_id: user.sub, role: user.role, unit_id: user.unit_id ?? null }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`Session validation service returned ${response.status}`);
  const result = await response.json() as { active?: boolean };
  return result.active === true;
}

function responseError(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message } });
}

function resolveService(path: string) {
  const service = services.find((candidate) => path === candidate.prefix || path.startsWith(`${candidate.prefix}/`));
  if (!service) return null;
  const base = process.env[service.env] ?? service.fallback;
  const downstreamPath = service.strip ? path.slice(service.strip.length) || '/' : path;
  return new URL(downstreamPath, `${base.replace(/\/$/, '')}/`).toString();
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

function requiredRole(path: string, method: string): UserRole[] | null {
  if (path.startsWith('/auth/admin/users')) return ['ADM'];
  if (/^\/directory\/(units|facilities|buildings|faculties|programs|laboratories)(?:\/|$)/.test(path)
      && ['POST', 'PATCH', 'DELETE'].includes(method)) return ['ADM'];
  if (path === '/complaints/categories' && ['POST', 'PATCH', 'DELETE'].includes(method)) return ['ADM'];
  if (/^\/lost-found\/items\/[0-9a-f-]{36}\/claims$/i.test(path) && method === 'GET') return ['MHS', 'DSN', 'ADM'];
  if (path === '/complaints' && method === 'POST' || path === '/complaints/mine' && method === 'GET') return ['MHS', 'DSN'];
  if (/^\/complaints\/[0-9a-f-]{36}\/additional-data$/i.test(path) && method === 'PATCH') return ['MHS', 'DSN'];
  if (path === '/complaints' && method === 'GET') return ['ADM', 'PTG'];
  if (/^\/complaints\/[0-9a-f-]{36}(?:\/history)?$/i.test(path) && method === 'GET') return ['MHS', 'DSN', 'ADM', 'PTG'];
  if (/^\/complaints\/[0-9a-f-]{36}\/attachments$/i.test(path) && method === 'POST') return ['MHS', 'DSN'];
  if (/^\/complaints\/[0-9a-f-]{36}\/status$/i.test(path) && method === 'PATCH') return ['ADM', 'PTG'];
  if (/^\/complaints\/[0-9a-f-]{36}\/assignment$/i.test(path) && method === 'PATCH') return ['ADM'];
  if (/^\/complaints\/[0-9a-f-]{36}\/assignable-officers$/i.test(path) && method === 'GET') return ['ADM'];
  if (path === '/lost-found/items' && method === 'POST' || path === '/lost-found/items/mine' && method === 'GET'
      || path === '/lost-found/claims/mine' && method === 'GET'
      || /^\/lost-found\/items\/[0-9a-f-]{36}\/claims$/i.test(path) && method === 'POST') return ['MHS', 'DSN'];
  if (path === '/lost-found/tasks' && method === 'GET' || /^\/lost-found\/items\/[0-9a-f-]{36}\/custody\/confirm$/i.test(path) && method === 'POST'
      || path === '/lost-found/claims/validate-ticket' && method === 'POST' || path === '/lost-found/claims/confirm-handover' && method === 'POST') return ['PTG'];
  if (/^\/lost-found\/claims\/[0-9a-f-]{36}\/(history|evidence|messages)$/i.test(path) && ['GET','POST'].includes(method)) return ['MHS', 'DSN', 'ADM'];
  if (/^\/lost-found\/items\/[0-9a-f-]{36}\/claims$/i.test(path) && method === 'GET') return ['MHS', 'DSN', 'ADM'];
  if (path.startsWith('/lost-found/claims') || path === '/lost-found/statistics' || /^\/lost-found\/items\/[0-9a-f-]{36}\/status$/i.test(path)) return ['ADM'];
  if (path.startsWith('/notifications')) return ['MHS', 'DSN', 'PTG', 'ADM'];
  return null;
}

function isInternalPath(path: string) {
  return path === '/internal' || path.startsWith('/internal/')
    || path === '/auth/internal' || path.startsWith('/auth/internal/')
    || path === '/directory/internal' || path.startsWith('/directory/internal/');
}

export function buildProxyMiddleware(jwt: JwtService) {
  return async (req: Request, res: Response, _next: NextFunction) => {
    const fullPath = req.originalUrl;
    const queryAt = fullPath.indexOf('?');
    const rawPath = queryAt === -1 ? fullPath : fullPath.slice(0, queryAt);
    const path = rawPath.replace(/^\/api\/v1/, '') || '/';
    const query = queryAt === -1 ? '' : fullPath.slice(queryAt);

    if (isInternalPath(path)) return responseError(res, 404, 'NOT_FOUND', 'Route was not found');
    const baseUrl = resolveService(path);
    if (!baseUrl) return responseError(res, 404, 'NOT_FOUND', 'Route was not found');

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
      if (user.token_use !== 'access' || !isUuid(user.sub) || !isUuid(user.sid) || !roles.includes(user.role)) {
        return responseError(res, 401, 'UNAUTHORIZED', 'Access token claims are invalid');
      }
      try {
        if (!await isSessionActive(user)) return responseError(res, 401, 'UNAUTHORIZED', 'Access token session is expired or revoked');
      } catch {
        return responseError(res, 503, 'AUTH_SERVICE_UNAVAILABLE', 'Authentication service is temporarily unavailable');
      }
      const allowed = requiredRole(path, req.method);
      if (allowed && !allowed.includes(user.role)) return responseError(res, 403, 'FORBIDDEN', 'This operation is not enabled for your role');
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
      headers.set('x-session-id', user.sid);
      if (user.unit_id) headers.set('x-user-unit-id', user.unit_id);
    }

    const init: RequestInit & { duplex?: 'half' } = { method: req.method, headers, signal: AbortSignal.timeout(15_000) };
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (req.body !== undefined && req.body !== null && !contentType?.includes('multipart/form-data')) {
        init.body = JSON.stringify(req.body);
        if (!headers.has('content-type')) headers.set('content-type', 'application/json');
      } else {
        init.body = Readable.toWeb(req) as unknown as BodyInit;
        init.duplex = 'half';
      }
    }

    try {
      const upstream = await fetch(`${baseUrl}${query}`, init);
      res.status(upstream.status);
      for (const header of ['content-type', 'content-disposition', 'cache-control', 'etag']) {
        const value = upstream.headers.get(header);
        if (value) res.setHeader(header, value);
      }
      if (upstream.status === 204) return res.end();
      const bytes = Buffer.from(await upstream.arrayBuffer());
      return res.send(bytes);
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      return responseError(res, timedOut ? 504 : 502, timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE', timedOut ? 'Service request timed out' : 'Service is temporarily unavailable');
    }
  };
}
