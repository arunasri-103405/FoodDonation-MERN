import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import { login } from '../src/controllers/authController.js';

function invoke(req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; resolve(this); return this; }
    };
    login(req, res, reject);
  });
}

function stubUserLookup(t, user, onLookup = () => {}) {
  const originalFindOne = User.findOne;
  User.findOne = filter => {
    onLookup(filter);
    return { select: async projection => {
      assert.equal(projection, '+password');
      return user;
    } };
  };
  t.after(() => { User.findOne = originalFindOne; });
}

function useTestSecret(t) {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'auth-controller-test-secret';
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
}

test('login returns a token and public user payload for valid credentials', async t => {
  useTestSecret(t);
  const user = {
    _id: 'test-user-id',
    name: 'Test User',
    email: 'person@example.com',
    role: 'recipient',
    organisation: 'Test Organisation',
    comparePassword: async candidate => candidate === 'correct-test-password'
  };
  let lookupFilter;
  stubUserLookup(t, user, filter => { lookupFilter = filter; });

  const res = await invoke({
    body: { email: 'Person@Example.com', password: 'correct-test-password' }
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(lookupFilter, { email: 'person@example.com' });
  assert.equal(typeof res.body.token, 'string');
  const claims = jwt.verify(res.body.token, process.env.JWT_SECRET);
  assert.equal(claims.id, 'test-user-id');
  assert.equal(typeof claims.iat, 'number');
  assert.deepEqual(res.body.user, {
    id: 'test-user-id',
    name: 'Test User',
    email: 'person@example.com',
    role: 'recipient',
    organisation: 'Test Organisation'
  });
});

test('login rejects an incorrect password with the standard invalid-credentials response', async t => {
  stubUserLookup(t, {
    comparePassword: async () => false
  });

  const res = await invoke({
    body: { email: 'person@example.com', password: 'incorrect-test-password' }
  });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: 'Invalid email or password.' });
});

test('login rejects an email that has no matching account', async t => {
  stubUserLookup(t, null);

  const res = await invoke({
    body: { email: 'missing@example.com', password: 'test-password' }
  });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: 'Invalid email or password.' });
});
