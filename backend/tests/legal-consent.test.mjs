import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { OAuth2Client } from 'google-auth-library';

test('flujo legal en backend: registro, rechazo de manipulacion, Google OAuth nuevo y usuario existente', async () => {
  process.env.DATABASE_URL ||= 'mysql://usuario:clave@localhost:3306/pcdex_test';
  process.env.SESSION_SECRET ||= '0123456789abcdef0123456789abcdef';
  process.env.EMAIL_CODE_SECRET ||= 'fedcba9876543210fedcba9876543210';
  process.env.TRUST_PROXY = '1';
  process.env.GOOGLE_CLIENT_ID ||= 'client-id-prueba';
  process.env.GOOGLE_CLIENT_SECRET ||= 'client-secret-prueba';
  process.env.GOOGLE_REDIRECT_URI ||= 'http://localhost:3000/api/auth/google/callback';

  const { prisma } = await import('../src/config/database.js');
  const { hashPassword } = await import('../src/modules/auth/crypto.js');
  const { createApp } = await import('../src/app.js');

  const originalSession = prisma.session;
  const originalUser = prisma.user;
  const originalTransaction = prisma.$transaction;
  const originalGetToken = OAuth2Client.prototype.getToken;
  const originalVerify = OAuth2Client.prototype.verifyIdToken;

  const sessions = new Map();
  const users = new Map();
  const identities = new Map();
  let googleNonce = '';

  const existingPasswordHash = await hashPassword('ClaveExistente123!');
  users.set('existente@example.invalid', {
    id: 'user-existente',
    email: 'existente@example.invalid',
    username: 'Existente',
    passwordHash: existingPasswordHash,
    credentialVersion: 0,
    totpEnabled: false,
    roles: [{ roleName: 'USER' }],
  });

  const findById = (id) => [...users.values()].find((item) => item.id === id) ?? null;

  Object.defineProperty(prisma, 'session', {
    configurable: true,
    value: {
      findUnique: async ({ where }) => sessions.get(where.id) ?? null,
      upsert: async ({ where, create, update }) => {
        const next = sessions.has(where.id) ? { ...sessions.get(where.id), ...update } : create;
        sessions.set(where.id, next);
        return next;
      },
      deleteMany: async ({ where }) => ({ count: sessions.delete(where.id) ? 1 : 0 }),
      updateMany: async () => ({ count: 1 }),
    },
  });

  const userDelegate = {
    findUnique: async ({ where }) => (where.email ? users.get(where.email) ?? null : findById(where.id)),
    create: async ({ data }) => {
      const created = {
        id: `user-${users.size + 1}`,
        email: data.email,
        username: data.username,
        passwordHash: data.passwordHash ?? null,
        credentialVersion: 0,
        totpEnabled: false,
        roles: [{ roleName: 'USER' }],
      };
      users.set(created.email, created);
      if (data.googleIdentity) {
        identities.set(data.googleIdentity.create.googleSub, created);
      }
      return created;
    },
  };

  Object.defineProperty(prisma, 'user', { configurable: true, value: userDelegate });
  Object.defineProperty(prisma, '$transaction', {
    configurable: true,
    value: async (callback) => callback({
      user: userDelegate,
      googleIdentity: {
        findUnique: async ({ where }) => (identities.has(where.googleSub) ? { user: identities.get(where.googleSub) } : null),
      },
      role: { upsert: async () => ({ name: 'ADMIN' }) },
      userRole: { upsert: async () => ({}) },
    }),
  });

  OAuth2Client.prototype.getToken = async () => ({ tokens: { id_token: 'fake-id-token' } });
  OAuth2Client.prototype.verifyIdToken = async () => ({
    getPayload: () => ({
      nonce: googleNonce,
      sub: 'google-sub-nuevo',
      email: 'nuevo.google@example.invalid',
      email_verified: true,
      name: 'Nuevo Google',
    }),
  });

  process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
  delete process.env.TURNSTILE_SECRET_KEY;

  const server = createApp().listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;

    async function newClient(ip) {
      const res = await fetch(`${base}/api/auth/session`, { headers: { 'x-forwarded-for': ip } });
      let cookie = res.headers.get('set-cookie').split(';')[0];
      let csrf = (await res.json()).data.csrfToken;
      return {
        getCookie: () => cookie,
        getCsrf: () => csrf,
        async get(path) {
          return fetch(`${base}${path}`, {
            headers: { cookie, 'x-forwarded-for': ip },
            redirect: 'manual',
          });
        },
        async post(path, body) {
          const response = await fetch(`${base}${path}`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              cookie,
              'x-csrf-token': csrf,
              'x-forwarded-for': ip,
            },
            body: JSON.stringify(body),
            redirect: 'manual',
          });
          const nextCookie = response.headers.get('set-cookie');
          if (nextCookie) cookie = nextCookie.split(';')[0];
          const text = await response.text();
          let json = null;
          try { json = JSON.parse(text); } catch {}
          if (json?.data?.csrfToken) csrf = json.data.csrfToken;
          return { status: response.status, json };
        },
      };
    }

    const client1 = await newClient('192.0.2.10');
    assert.equal((await client1.post('/api/auth/register', {
      email: 'legal1@example.invalid',
      username: 'Legal Uno',
      password: 'ContrasenaSegura123!',
      acceptTerms: false,
      acceptPrivacy: true,
    })).status, 400);

    assert.equal((await client1.post('/api/auth/register', {
      email: 'legal1@example.invalid',
      username: 'Legal Uno',
      password: 'ContrasenaSegura123!',
      acceptTerms: true,
      acceptPrivacy: false,
    })).status, 400);

    assert.equal((await client1.post('/api/auth/register', {
      email: 'legal1@example.invalid',
      username: 'Legal Uno',
      password: 'ContrasenaSegura123!',
      acceptTerms: true,
      acceptPrivacy: true,
      acceptedAt: '2020-01-01T00:00:00.000Z',
    })).status, 400);

    const registered = await client1.post('/api/auth/register', {
      email: 'legal1@example.invalid',
      username: 'Legal Uno',
      password: 'ContrasenaSegura123!',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(registered.status, 201);
    assert.equal(registered.json.data.legal.accepted, true);
    assert.equal(registered.json.data.legal.termsVersion, '1.0.0');
    assert.equal(registered.json.data.legal.privacyVersion, '1.0.0');
    assert.equal(registered.json.data.legal.method, 'register');
    assert.equal(registered.json.data.legal.persistedInDatabase, false);

    const client2 = await newClient('192.0.2.11');
    const loginExisting = await client2.post('/api/auth/login', {
      email: 'existente@example.invalid',
      password: 'ClaveExistente123!',
    });
    assert.equal(loginExisting.status, 200);
    const sessionBeforeAccept = await (await client2.get('/api/auth/session')).json();
    assert.equal(sessionBeforeAccept.data.legal.accepted, false);

    assert.equal((await client2.post('/api/auth/legal/accept', { acceptTerms: true, acceptPrivacy: false })).status, 400);
    assert.equal((await client2.post('/api/auth/legal/accept', {
      acceptTerms: true, acceptPrivacy: true, userId: 'otro-usuario',
    })).status, 400);

    const acceptedExisting = await client2.post('/api/auth/legal/accept', {
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(acceptedExisting.status, 200);
    assert.equal(acceptedExisting.json.data.accepted, true);
    assert.equal(acceptedExisting.json.data.method, 'profile_update');

    const anon = await newClient('192.0.2.12');
    assert.equal((await anon.post('/api/auth/legal/accept', { acceptTerms: true, acceptPrivacy: true })).status, 401);

    process.env.AUTH_CAPTCHA_EXPANDED = 'false';
    const googleClient = await newClient('192.0.2.13');
    const startGoogle = await googleClient.get('/api/auth/google');
    assert.equal(startGoogle.status, 302);
    const googleAuthUrl = new URL(startGoogle.headers.get('location'));
    googleNonce = googleAuthUrl.searchParams.get('nonce');
    const callbackRes = await googleClient.get(`/api/auth/google/callback?state=${googleAuthUrl.searchParams.get('state')}&code=codigo-ok`);
    assert.equal(callbackRes.status, 303);
    assert.match(callbackRes.headers.get('location'), /#\/login\?google_consent=1$/);
    const consentCookie = callbackRes.headers.get('set-cookie').split(';')[0];
    const pendingRes = await fetch(`${base}/api/auth/session`, { headers: { cookie: consentCookie, 'x-forwarded-for': '192.0.2.13' } });
    const pendingJson = await pendingRes.json();
    assert.equal(pendingJson.data.pendingGoogleConsent.email, 'nuevo.google@example.invalid');
    assert.equal(users.has('nuevo.google@example.invalid'), false);

    const rejectGoogle = await fetch(`${base}/api/auth/google/complete-registration`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: consentCookie,
        'x-csrf-token': pendingJson.data.csrfToken,
        'x-forwarded-for': '192.0.2.13',
      },
      body: JSON.stringify({ acceptTerms: false, acceptPrivacy: true }),
    });
    assert.equal(rejectGoogle.status, 400);
    assert.equal(users.has('nuevo.google@example.invalid'), false);

    const acceptGoogle = await fetch(`${base}/api/auth/google/complete-registration`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: consentCookie,
        'x-csrf-token': pendingJson.data.csrfToken,
        'x-forwarded-for': '192.0.2.13',
      },
      body: JSON.stringify({ acceptTerms: true, acceptPrivacy: true }),
    });
    assert.equal(acceptGoogle.status, 201);
    const acceptGoogleJson = await acceptGoogle.json();
    assert.equal(acceptGoogleJson.data.user.email, 'nuevo.google@example.invalid');
    assert.equal(acceptGoogleJson.data.legal.accepted, true);
    assert.equal(acceptGoogleJson.data.legal.method, 'google_oauth');
    assert.equal(users.has('nuevo.google@example.invalid'), true);
  } finally {
    delete process.env.AUTH_CAPTCHA_EXPANDED;
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    Object.defineProperty(prisma, 'session', { value: originalSession, configurable: true });
    Object.defineProperty(prisma, 'user', { value: originalUser, configurable: true });
    Object.defineProperty(prisma, '$transaction', { value: originalTransaction, configurable: true });
    OAuth2Client.prototype.getToken = originalGetToken;
    OAuth2Client.prototype.verifyIdToken = originalVerify;
  }
});
