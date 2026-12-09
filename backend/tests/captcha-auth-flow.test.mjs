// Cloudflare, Google y el almacén de sesiones se simulan; no usa servicios ni cuentas reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import nodemailer from 'nodemailer';

test('las rutas sensibles exigen el reto correcto y Google inicia OAuth sin exponer el token', async () => {
  Object.assign(process.env, {
    NODE_ENV: 'production', DATABASE_URL: 'mysql://test:test@127.0.0.1:3306/test',
    SESSION_SECRET: 'solo-prueba-secreto-de-sesion-mas-de-32',
    EMAIL_CODE_SECRET: 'solo-prueba-secreto-de-correo-mas-de-32',
    SMTP_USER: 'remitente@example.invalid',
    SMTP_PASSWORD: 'clave-smtp-simulada',
    COOKIE_SECURE: 'false', FRONTEND_URL: 'https://pcdex.example.invalid',
    FRONTEND_ORIGIN: 'https://pcdex.example.invalid', TURNSTILE_SITE_KEY: 'clave-publica-de-prueba',
    TURNSTILE_SECRET_KEY: 'secreto-de-prueba', REQUIRE_EMAIL_VERIFICATION: 'true',
    GOOGLE_CLIENT_ID: 'cliente-de-prueba', GOOGLE_CLIENT_SECRET: 'secreto-de-prueba',
    GOOGLE_REDIRECT_URI: 'https://pcdex.example.invalid/api/auth/google/callback',
  });
  delete process.env.AUTH_CAPTCHA_EXPANDED;
  const { prisma } = await import('../src/config/database.ts');
  const { createApp } = await import('../src/app.ts');
  const { OAuth2Client } = await import('google-auth-library');
  const originalSession = prisma.session, originalUser = prisma.user, originalTransaction = prisma.$transaction, originalEmailVerification = prisma.emailVerification;
  const originalFetch = globalThis.fetch, originalGetToken = OAuth2Client.prototype.getToken, originalVerify = OAuth2Client.prototype.verifyIdToken, originalTransport = nodemailer.createTransport;
  const sessions = new Map();
  const verifications = new Map();
  let savedUser = null;
  let capturedEmailCode = '';
  let googleNonce = '';
  nodemailer.createTransport = () => ({
    sendMail: async ({ text }) => {
      const match = String(text).match(/\b(\d{6})\b/);
      capturedEmailCode = match ? match[1] : '';
      return { messageId: 'simulado' };
    },
    close: () => {},
  });
  const googleUser = { id: 'google-prueba', email: 'google@example.invalid', username: 'Prueba Google',
    passwordHash: null, credentialVersion: 0, totpEnabled: false, roles: [{ roleName: 'USER' }] };
  const fakeSession = {
    findUnique: async ({ where }) => sessions.get(where.id) ?? null,
    upsert: async ({ where, create, update }) => {
      const value = sessions.has(where.id) ? { ...sessions.get(where.id), ...update } : create;
      sessions.set(where.id, value); return value;
    },
    deleteMany: async ({ where }) => ({ count: sessions.delete(where.id) ? 1 : 0 }),
    updateMany: async () => ({ count: 1 }),
  };
  Object.defineProperty(prisma, 'session', { value: fakeSession, configurable: true });
  Object.defineProperty(prisma, 'emailVerification', {
    configurable: true,
    value: {
      upsert: async ({ where, create, update }) => {
        const record = verifications.has(where.email) ? { ...verifications.get(where.email), ...update } : create;
        verifications.set(where.email, record);
        return record;
      },
      findUnique: async ({ where }) => verifications.get(where.email) ?? null,
      updateMany: async () => ({ count: 1 }),
      deleteMany: async ({ where }) => ({ count: verifications.delete(where.email) ? 1 : 0 }),
    },
  });
  Object.defineProperty(prisma, 'user', { configurable: true, value: {
    findUnique: async ({ where }) => where.id === googleUser.id ? googleUser :
      savedUser && (where.email === savedUser.email || where.id === savedUser.id) ? savedUser : null,
    create: async ({ data }) => {
      savedUser = { id: 'usuario-prueba', ...data, credentialVersion: 0, totpEnabled: false, roles: [{ roleName: 'USER' }] };
      return savedUser;
    },
  } });
  Object.defineProperty(prisma, '$transaction', { configurable: true, value: async callback => callback({
    googleIdentity: { findUnique: async () => ({ user: googleUser }) },
    emailVerification: { deleteMany: async () => ({ count: 1 }) },
    user: {
      create: async ({ data }) => {
        savedUser = { id: 'usuario-correo-unico', ...data, credentialVersion: 0, totpEnabled: false, roles: [{ roleName: 'USER' }] };
        return savedUser;
      },
    },
  }) });
  OAuth2Client.prototype.getToken = async () => ({ tokens: { id_token: 'token-simulado' } });
  OAuth2Client.prototype.verifyIdToken = async () => ({ getPayload: () => ({
    nonce: googleNonce, sub: 'identidad-prueba', email: googleUser.email, email_verified: true,
  }) });
  globalThis.fetch = async (url, init) => {
    if (String(url) !== 'https://challenges.cloudflare.com/turnstile/v0/siteverify') throw new Error('Red externa bloqueada en la prueba');
    const token = new URLSearchParams(String(init?.body)).get('response');
    return Response.json({ success: true, action: token, hostname: 'pcdex.example.invalid' });
  };
  const server = createApp().listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const sessionResponse = await originalFetch(base + '/api/auth/session');
    let cookie = sessionResponse.headers.get('set-cookie').split(';')[0];
    let csrf = (await sessionResponse.json()).data.csrfToken;
    const post = (path, data) => originalFetch(base + path, { method: 'POST', headers: {
      'content-type': 'application/json', cookie, 'x-csrf-token': csrf,
    }, body: JSON.stringify(data), redirect: 'manual' });
    const getGoogle = (query = '') => originalFetch(base + '/api/auth/google' + query, { headers: { cookie }, redirect: 'manual' });
    const attempts = [
      ['/login', { email: 'prueba@example.invalid', password: 'clave-de-prueba' }],
      ['/register', { email: 'prueba@example.invalid', username: 'Prueba', password: 'clave-de-prueba' }],
      ['/verification/email', { email: 'prueba@example.invalid' }],
      ['/password-reset/request', { email: 'prueba@example.invalid' }],
      ['/password-reset/confirm', { token: 'prueba', newPassword: 'clave-de-prueba' }],
      ['/google/prepare', { intent: '' }],
    ];
    for (const [path, body] of attempts) assert.equal((await post('/api/auth' + path, body)).status, 400, path);
    assert.equal((await post('/api/auth/google/prepare', { intent: '', captchaToken: 'login' })).status, 401);
    assert.match((await getGoogle()).headers.get('location'), /captcha_requerido/);
    process.env.AUTH_CAPTCHA_EXPANDED = 'false';
    assert.equal((await getGoogle()).status, 302); // Solo durante el despliegue por etapas.
    delete process.env.AUTH_CAPTCHA_EXPANDED;
    assert.equal((await post('/api/auth/google/prepare', { intent: 'crear_contrasena', captchaToken: 'google' })).status, 403);
    const accepted = await post('/api/auth/google/prepare', { intent: '', captchaToken: 'google' });
    assert.equal(accepted.status, 200);
    const googleUrl = (await accepted.json()).data.url;
    assert.equal(new URL(googleUrl).hostname, 'accounts.google.com');
    assert.equal(googleUrl.includes('captchaToken'), false);
    assert.match((await getGoogle()).headers.get('location'), /captcha_requerido/);
    const googleRequest = new URL(googleUrl);
    googleNonce = googleRequest.searchParams.get('nonce');
    const callback = await originalFetch(base + '/api/auth/google/callback?' + new URLSearchParams({
      state: googleRequest.searchParams.get('state'), code: 'codigo-simulado',
    }), { headers: { cookie }, redirect: 'manual' });
    assert.equal(callback.status, 303);
    assert.match(callback.headers.get('location'), /#\/home$/);
    const googleCookie = callback.headers.get('set-cookie').split(';')[0];
    const loggedGoogle = await originalFetch(base + '/api/auth/session', { headers: { cookie: googleCookie } });
    assert.equal((await loggedGoogle.json()).data.user.id, googleUser.id);

    // El registro y acceso con contraseña también funcionan cuando el reto simulado es correcto.
    const newSession = await originalFetch(base + '/api/auth/session');
    cookie = newSession.headers.get('set-cookie').split(';')[0];
    csrf = (await newSession.json()).data.csrfToken;
    process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
    const registered = await post('/api/auth/register', {
      email: 'usuario@example.invalid', username: 'Prueba', password: 'una-clave-de-prueba',
      captchaToken: 'register', acceptTerms: true, acceptPrivacy: true,
    });
    assert.equal(registered.status, 201);
    const fresh = await originalFetch(base + '/api/auth/session');
    const loginCookie = fresh.headers.get('set-cookie').split(';')[0];
    const loginCsrf = (await fresh.json()).data.csrfToken;
    const loggedIn = await originalFetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: loginCookie, 'x-csrf-token': loginCsrf },
      body: JSON.stringify({ email: 'usuario@example.invalid', password: 'una-clave-de-prueba', captchaToken: 'login' }),
    });
    assert.equal(loggedIn.status, 200);

    // Credenciales incorrectas con CAPTCHA válido deben fallar en 401 sin crear sesión.
    const wrongSession = await originalFetch(base + '/api/auth/session');
    const wrongCookie = wrongSession.headers.get('set-cookie').split(';')[0];
    const wrongCsrf = (await wrongSession.json()).data.csrfToken;
    const wrongCreds = await originalFetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: wrongCookie, 'x-csrf-token': wrongCsrf },
      body: JSON.stringify({ email: 'usuario@example.invalid', password: 'clave-incorrecta-123', captchaToken: 'login' }),
    });
    assert.equal(wrongCreds.status, 401);

    // Registro con verificación de correo requiere UN SOLO CAPTCHA al solicitar el código para el mismo correo y sesión.
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    const regSession = await originalFetch(base + '/api/auth/session');
    cookie = regSession.headers.get('set-cookie').split(';')[0];
    csrf = (await regSession.json()).data.csrfToken;
    const verificationRequest = await post('/api/auth/verification/email', {
      email: 'correo-unico@example.invalid',
      captchaToken: 'register',
    });
    assert.equal(verificationRequest.status, 202);
    assert.equal((await verificationRequest.json()).data.captchaVerifiedForRegister, true);
    assert.match(capturedEmailCode, /^\d{6}$/);
    // Cambiar el correo sin nuevo CAPTCHA sigue rechazando en 400.
    const mismatchRegister = await post('/api/auth/register', {
      email: 'otro-correo@example.invalid',
      username: 'Otro',
      password: 'una-clave-de-prueba',
      codigo: capturedEmailCode,
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(mismatchRegister.status, 400);
    // El mismo correo con el código válido completa el registro (201) sin exigir un segundo CAPTCHA.
    const completedSingleCaptcha = await post('/api/auth/register', {
      email: 'correo-unico@example.invalid',
      username: 'PruebaUnica',
      password: 'una-clave-de-prueba',
      codigo: capturedEmailCode,
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(completedSingleCaptcha.status, 201);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    Object.defineProperty(prisma, 'session', { value: originalSession, configurable: true });
    Object.defineProperty(prisma, 'user', { value: originalUser, configurable: true });
    Object.defineProperty(prisma, '$transaction', { value: originalTransaction, configurable: true });
    Object.defineProperty(prisma, 'emailVerification', { value: originalEmailVerification, configurable: true });
    nodemailer.createTransport = originalTransport;
    OAuth2Client.prototype.getToken = originalGetToken;
    OAuth2Client.prototype.verifyIdToken = originalVerify;
    globalThis.fetch = originalFetch;
  }
});
