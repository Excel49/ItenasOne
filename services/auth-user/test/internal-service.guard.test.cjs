const { test } = require('node:test');
const assert = require('node:assert/strict');
const { UnauthorizedException, ServiceUnavailableException } = require('@nestjs/common');
const { InternalServiceGuard } = require('../dist/security/internal-service.guard');

function context(key) {
  return { switchToHttp: () => ({ getRequest: () => ({ header: () => key }) }) };
}

test('internal Auth routes accept only the configured service key', () => {
  const previous = process.env.INTERNAL_SERVICE_KEY;
  process.env.INTERNAL_SERVICE_KEY = 'test-only-internal-key';
  try {
    assert.equal(new InternalServiceGuard().canActivate(context('test-only-internal-key')), true);
    assert.throws(() => new InternalServiceGuard().canActivate(context('wrong-key')), UnauthorizedException);
    assert.throws(() => new InternalServiceGuard().canActivate(context(undefined)), UnauthorizedException);
  } finally {
    if (previous === undefined) delete process.env.INTERNAL_SERVICE_KEY;
    else process.env.INTERNAL_SERVICE_KEY = previous;
  }
});

test('internal Auth routes fail closed when no key is configured', () => {
  const previous = process.env.INTERNAL_SERVICE_KEY;
  delete process.env.INTERNAL_SERVICE_KEY;
  try {
    assert.throws(() => new InternalServiceGuard().canActivate(context('anything')), ServiceUnavailableException);
  } finally {
    if (previous !== undefined) process.env.INTERNAL_SERVICE_KEY = previous;
  }
});
