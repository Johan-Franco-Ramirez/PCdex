// PCdex: Comprueba rutas de autenticación con datos y proveedores simulados, sin requerir credenciales reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import nodemailer from 'nodemailer';
import { OAuth2Client } from 'google-auth-library';

test('registro por código y acceso Google con proveedores y base simulados', async () => {
  process.env.SESSION_SECRET = 'solo-prueba-secreto-de-sesion-mas-de-32';
  process.env.TRUST_PROXY = '1';
  process.env.EMAIL_CODE_SECRET = 'solo-prueba-secreto-de-correo-mas-de-32';
  process.env.TOTP_ENCRYPTION_KEY = 'solo-prueba-clave-totp-de-mas-de-32';
  process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
  process.env.SMTP_USER = 'remitente@example.invalid';
  process.env.SMTP_PASSWORD = 'no-es-una-credencial-real';
  process.env.GOOGLE_CLIENT_ID = 'cliente-de-prueba';
  process.env.GOOGLE_CLIENT_SECRET = 'secreto-de-prueba';
  process.env.GOOGLE_REDIRECT_URI = 'http://localhost:8081/api/auth/google/callback';
  process.env.DATABASE_URL = 'mysql://test:test@127.0.0.1:3306/aislada';
  const { prisma } = await import('../src/config/database.ts');
  const { createApp } = await import('../src/app.ts');
  const original = {
    session: prisma.session, user: prisma.user, emailVerification: prisma.emailVerification,
    transaction: prisma.$transaction, transport: nodemailer.createTransport,
    getToken: OAuth2Client.prototype.getToken, verify: OAuth2Client.prototype.verifyIdToken
  };
  const sessions = new Map(), users = new Map(), challenges = new Map(), identities = new Map();
  let sentCode = '', tokenExchanges = 0, profile = {};
  const matches = (record, where) => !!record &&
    (!where.codeHash || record.codeHash === where.codeHash) &&
    (!where.expiresAt?.gt || record.expiresAt > where.expiresAt.gt) &&
    (where.attempts?.lt === undefined || record.attempts < where.attempts.lt) &&
    (where.attempts?.lte === undefined || record.attempts <= where.attempts.lte);
  const db = {
    role: { upsert: async () => ({ name: 'ADMIN' }) },
    userRole: { upsert: async ({ create }) => {
      const user = [...users.values()].find(value => value.id === create.userId);
      if (!user.roles.some(role => role.roleName === create.roleName)) user.roles.push({ roleName: create.roleName });
      return create;
    } },
    user: {
      findUnique: async ({ where }) => {
        const value = where.email ? users.get(where.email) : [...users.values()].find(u => u.id === where.id);
        return value ? structuredClone(value) : null;
      },
      findUniqueOrThrow: async ({ where }) => [...users.values()].find(u => u.id === where.id),
      updateMany: async ({ where, data }) => {
        const user = [...users.values()].find(value => value.id === where.id);
        if (!user || (where.totpSecret === null && user.totpSecret != null) ||
          (where.totpEnabled === false && user.totpEnabled !== false) ||
          (where.lastTotpStep && BigInt(user.lastTotpStep ?? -1) >= where.lastTotpStep.lt)) return { count: 0 };
        if (where.passwordHash === null && user.passwordHash !== null) return { count: 0 };
        if (where.credentialVersion !== undefined && where.credentialVersion !== user.credentialVersion) return { count: 0 };
        const { credentialVersion, ...fields } = data;
        Object.assign(user, fields);
        if (credentialVersion?.increment) user.credentialVersion += credentialVersion.increment;
        return { count: 1 };
      },
      create: async ({ data }) => {
        if (users.has(data.email)) throw new Error('Correo duplicado de prueba');
        const user = { id: `user-${users.size + 1}`, email: data.email, username: data.username, passwordHash: data.passwordHash, credentialVersion: 0, totpEnabled: false, roles: [{ roleName: 'USER' }] };
        users.set(user.email, user);
        if (data.googleIdentity) identities.set(data.googleIdentity.create.googleSub, user);
        return user;
      }
    },
    googleIdentity: { findUnique: async ({ where }) => identities.has(where.googleSub) ? { user: identities.get(where.googleSub) } : null },
    googleReauthProof: { deleteMany: async ({ where }) => ({ count: where.tokenHash ? 1 : 0 }), create: async ({ data }) => data },
    emailVerification: {
      findUnique: async ({ where }) => challenges.get(where.email) ?? null,
      upsert: async ({ where, create, update }) => {
        const previous = challenges.get(where.email);
        const next = previous ? { ...previous, ...update } : { ...create, attempts: 0 };
        challenges.set(where.email, next); return next;
      },
      updateMany: async ({ where }) => {
        const row = challenges.get(where.email);
        if (!matches(row, where)) return { count: 0 };
        row.attempts++; return { count: 1 };
      },
      deleteMany: async ({ where }) => {
        const row = challenges.get(where.email);
        if (!matches(row, where)) return { count: 0 };
        challenges.delete(where.email); return { count: 1 };
      }
    }
  };
  const fakeSession = {
    findUnique: async ({ where }) => sessions.get(where.id) ?? null,
    upsert: async ({ where, create, update }) => {
      const row = sessions.has(where.id) ? { ...sessions.get(where.id), ...update } : create;
      sessions.set(where.id, row); return row;
    },
    deleteMany: async ({ where }) => ({ count: sessions.delete(where.id) ? 1 : 0 }),
    updateMany: async () => ({ count: 1 })
  };
  Object.defineProperty(prisma, 'session', { value: fakeSession, configurable: true });
  Object.defineProperty(prisma, 'user', { value: db.user, configurable: true });
  Object.defineProperty(prisma, 'emailVerification', { value: db.emailVerification, configurable: true });
  Object.defineProperty(prisma, '$transaction', { value: async fn => fn(db), configurable: true });
  nodemailer.createTransport = () => ({ sendMail: async ({ text }) => { sentCode = text.match(/\b\d{6}\b/)[0]; }, close() {} });
  OAuth2Client.prototype.getToken = async () => { tokenExchanges++; return { tokens: { id_token: 'falso' } }; };
  OAuth2Client.prototype.verifyIdToken = async () => ({ getPayload: () => profile });
  let server = createApp().listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    let base = `http://127.0.0.1:${server.address().port}`;
    const freshSession = async () => {
      const response = await fetch(base + '/api/auth/session');
      return { cookie: response.headers.get('set-cookie').split(';')[0], csrf: (await response.json()).data.csrfToken };
    };
    const post = (path, body, session) => fetch(base + path, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: session.cookie, 'x-csrf-token': session.csrf },
      body: JSON.stringify(body), redirect: 'manual'
    });
    const session = await freshSession();
    const savedClientId = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    const notConfigured = await fetch(base + '/api/auth/google', { headers: { cookie: session.cookie }, redirect: 'manual' });
    assert.match(notConfigured.headers.get('location'), /no_configurado/);
    process.env.GOOGLE_CLIENT_ID = savedClientId;
    assert.equal((await post('/api/auth/verification/email', { email: 'usuario@example.invalid' }, session)).status, 202);
    assert.match(sentCode, /^\d{6}$/);
    const wrong = sentCode === '000000' ? '000001' : '000000';
    const input = { email: 'usuario@example.invalid', username: 'Usuario', password: 'Contrasena-12345', acceptTerms: true, acceptPrivacy: true };
    assert.equal((await post('/api/auth/register', { ...input, codigo: wrong }, session)).status, 400);
    assert.equal(challenges.get(input.email).attempts, 1);
    assert.equal((await post('/api/auth/register', { ...input, codigo: sentCode }, session)).status, 201);
    assert.equal(challenges.has(input.email), false);
    assert.equal(users.size, 1);
    const duplicateSession = await freshSession();
    assert.equal((await post('/api/auth/register', { ...input, codigo: sentCode }, duplicateSession)).status, 409);
    const limitedEmail = 'limite@example.invalid';
    assert.equal((await post('/api/auth/verification/email', { email: limitedEmail }, duplicateSession)).status, 202);
    const incorrect = sentCode === '000000' ? '000001' : '000000';
    const limitedInput = { ...input, email: limitedEmail, codigo: incorrect };
    for (let i = 0; i < 5; i++) assert.equal((await post('/api/auth/register', limitedInput, duplicateSession)).status, 400);
    assert.equal(challenges.get(limitedEmail).attempts, 5);
    assert.equal((await post('/api/auth/register', { ...limitedInput, codigo: sentCode }, duplicateSession)).status, 400);
    assert.equal(users.has(limitedEmail), false);
    const smtpPassword = process.env.SMTP_PASSWORD;
    delete process.env.SMTP_PASSWORD;
    assert.equal((await post('/api/auth/verification/email', { email: 'faltante@example.invalid' }, duplicateSession)).status, 503);
    process.env.SMTP_PASSWORD = smtpPassword;

    const googleSession = await freshSession();
    const begin = async () => {
      const response = await fetch(base + '/api/auth/google', { headers: { cookie: googleSession.cookie }, redirect: 'manual' });
      assert.equal(response.status, 302);
      return new URL(response.headers.get('location'));
    };
    const callback = (state, code = 'falso') => fetch(base + '/api/auth/google/callback?state=' + state + '&code=' + code, {
      headers: { cookie: googleSession.cookie }, redirect: 'manual'
    });
    const invalid = await begin();
    assert.equal(invalid.searchParams.get('code_challenge_method'), 'S256');
    assert.match((await callback('falso')).headers.get('location'), /solicitud_invalida/);
    assert.equal(tokenExchanges, 0);
    const attempt = await begin();
    profile = { sub: 'google-1', email: 'google@example.invalid', email_verified: true, name: 'Google', nonce: 'incorrecto' };
    assert.match((await callback(attempt.searchParams.get('state'))).headers.get('location'), /google_error=fallo/);
    assert.equal(users.size, 1);
    const valid = await begin();
    profile.nonce = valid.searchParams.get('nonce');
    const signedIn = await callback(valid.searchParams.get('state'));
    assert.match(signedIn.headers.get('location'), /#\/login\?google_consent=1$/);
    const consentCookie = signedIn.headers.get('set-cookie').split(';')[0];
    const consentSession = await (await fetch(base + '/api/auth/session', { headers: { cookie: consentCookie, 'x-forwarded-for': '192.0.2.24' } })).json();
    assert.equal(consentSession.data.user, null);
    assert.equal(consentSession.data.pendingGoogleConsent.email, 'google@example.invalid');
    const completedGoogle = await fetch(base + '/api/auth/google/complete-registration', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: consentCookie, 'x-csrf-token': consentSession.data.csrfToken, 'x-forwarded-for': '192.0.2.24' },
      body: JSON.stringify({ acceptTerms: true, acceptPrivacy: true }),
    });
    assert.equal(completedGoogle.status, 201);
    assert.equal(identities.get('google-1').email, 'google@example.invalid');
    assert.equal(users.size, 2);
    assert.match((await callback(valid.searchParams.get('state'))).headers.get('location'), /solicitud_invalida/);
    const collisionSession = await freshSession();
    const collisionStart = await fetch(base + '/api/auth/google', { headers: { cookie: collisionSession.cookie }, redirect: 'manual' });
    const collision = new URL(collisionStart.headers.get('location'));
    profile = { sub: 'google-otro', email: input.email, email_verified: true, nonce: collision.searchParams.get('nonce') };
    const rejected = await fetch(base + '/api/auth/google/callback?state=' + collision.searchParams.get('state') + '&code=falso', {
      headers: { cookie: collisionSession.cookie }, redirect: 'manual'
    });
    assert.match(rejected.headers.get('location'), /cuenta_existente/);
    assert.equal(identities.has('google-otro'), false);
    const adminSession = await freshSession();
    const adminStart = await fetch(base + '/api/auth/google', { headers: { cookie: adminSession.cookie }, redirect: 'manual' });
    const adminAttempt = new URL(adminStart.headers.get('location'));
    const admin = { id: 'admin', email: 'admin@example.invalid', username: 'Admin', credentialVersion: 0, totpEnabled: false, roles: [{ roleName: 'ADMIN' }] };
    identities.set('google-admin', admin);
    users.set(admin.email, admin);
    profile = { sub: 'google-admin', email: 'admin@example.invalid', email_verified: true, nonce: adminAttempt.searchParams.get('nonce') };
    const adminResult = await fetch(base + '/api/auth/google/callback?state=' + adminAttempt.searchParams.get('state') + '&code=falso', {
      headers: { cookie: adminSession.cookie }, redirect: 'manual'
    });
    assert.match(adminResult.headers.get('location'), /mfa_pending=1/);
    const adminCookie = adminResult.headers.get('set-cookie').split(';')[0];
    const pendingAdmin = await fetch(base + '/api/auth/session', { headers: { cookie: adminCookie } });
    const pendingData = (await pendingAdmin.json()).data;
    assert.equal(pendingData.user, null);
    assert.equal(pendingData.pendingTotp, true);
    assert.equal(pendingData.pendingTotpNeedsSetup, true);
    // Nueva instancia aislada para no agotar el limitador con todos los casos de prueba.
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}`;
    process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
    const legacySession = await freshSession();
    assert.equal((await post('/api/auth/verification/email', { email: 'antiguo@example.invalid' }, legacySession)).status, 503);
    assert.equal((await post('/api/auth/register', { email: 'antiguo@example.invalid', username: 'Anterior', password: 'Contrasena-12345', acceptTerms: true, acceptPrivacy: true }, legacySession)).status, 201);
    const support = { id: 'support', email: 'supportpcdex@gmail.com', username: 'Soporte', passwordHash: null, googleIdentity: { googleSub: 'google-support' }, credentialVersion: 0, totpEnabled: false, totpSecret: null, lastTotpStep: -1n, roles: [{ roleName: 'USER' }] };
    users.set(support.email, support);
    identities.set('google-support', support);
    const testTotpKey = process.env.TOTP_ENCRYPTION_KEY;
    delete process.env.TOTP_ENCRYPTION_KEY;
    const noKeySession = await freshSession();
    const noKeyHeaders = { cookie: noKeySession.cookie, 'x-forwarded-for': '192.0.2.27' };
    const noKeyStart = await fetch(base + '/api/auth/google', { headers: noKeyHeaders, redirect: 'manual' });
    const noKeyAttempt = new URL(noKeyStart.headers.get('location'));
    profile = { sub: 'google-support', email: support.email, email_verified: true, nonce: noKeyAttempt.searchParams.get('nonce') };
    const noKeyResult = await fetch(base + '/api/auth/google/callback?state=' + noKeyAttempt.searchParams.get('state') + '&code=falso', {
      headers: noKeyHeaders, redirect: 'manual'
    });
    assert.match(noKeyResult.headers.get('location'), /google_error=fallo/);
    assert.equal(support.roles.some(role => role.roleName === 'ADMIN'), false);
    process.env.TOTP_ENCRYPTION_KEY = testTotpKey;
    const supportSession = await freshSession();
    const supportStart = await fetch(base + '/api/auth/google', { headers: { cookie: supportSession.cookie }, redirect: 'manual' });
    const supportAttempt = new URL(supportStart.headers.get('location'));
    profile = { sub: 'google-support', email: support.email, email_verified: true, nonce: supportAttempt.searchParams.get('nonce') };
    const supportResult = await fetch(base + '/api/auth/google/callback?state=' + supportAttempt.searchParams.get('state') + '&code=falso', {
      headers: { cookie: supportSession.cookie }, redirect: 'manual'
    });
    assert.match(supportResult.headers.get('location'), /mfa_pending=1/);
    assert.ok(support.roles.some(role => role.roleName === 'ADMIN'));
    const supportCookie = supportResult.headers.get('set-cookie').split(';')[0];
    const supportPending = await fetch(base + '/api/auth/session', { headers: { cookie: supportCookie } });
    const supportData = (await supportPending.json()).data;
    assert.equal(supportData.user, null);
    assert.equal(supportData.pendingTotpNeedsSetup, true);
    const enrollment = await post('/api/auth/totp/setup', {}, { cookie: supportCookie, csrf: supportData.csrfToken });
    assert.equal(enrollment.status, 200);
    const secret = (await enrollment.json()).data.secret;
    const OTPAuth = await import('otpauth');
    const code = new OTPAuth.TOTP({ algorithm: 'SHA1', digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret) }).generate();
    const verified = await post('/api/auth/totp/verify', { code }, { cookie: supportCookie, csrf: supportData.csrfToken });
    assert.equal(verified.status, 200);
    const verifiedData = (await verified.json()).data;
    const verifiedUser = verifiedData.user;
    assert.equal(verifiedUser.mfa, true);
    assert.ok(verifiedUser.roles.includes('ADMIN'));
    // El administrador con MFA puede reautenticar Google para crear una contraseña.
    const verifiedCookie = verified.headers.get('set-cookie').split(';')[0];
    const profileHeaders = { cookie: verifiedCookie, 'x-forwarded-for': '192.0.2.25' };
    const setupStart = await fetch(base + '/api/auth/google?intent=crear_contrasena', { headers: profileHeaders, redirect: 'manual' });
    assert.equal(setupStart.status, 302);
    const setupAttempt = new URL(setupStart.headers.get('location'));
    profile = { sub: 'google-support', email: support.email, email_verified: true, nonce: setupAttempt.searchParams.get('nonce') };
    const setupCallback = await fetch(base + '/api/auth/google/callback?state=' + setupAttempt.searchParams.get('state') + '&code=falso', {
      headers: profileHeaders, redirect: 'manual'
    });
    assert.match(setupCallback.headers.get('location'), /google_setup=1/);
    const createPassword = await fetch(base + '/api/auth/perfil/contrasena/crear', {
      method: 'POST', headers: { ...profileHeaders, 'content-type': 'application/json', 'x-csrf-token': verifiedData.csrfToken },
      body: JSON.stringify({ newPassword: 'ClaveDePrueba123!' }),
    });
    assert.equal(createPassword.status, 200);
    assert.equal((await createPassword.json()).data.user.mfa, true);
    assert.ok(support.passwordHash);
    const passwordSession = await freshSession();
    const passwordLogin = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { cookie: passwordSession.cookie, 'content-type': 'application/json', 'x-csrf-token': passwordSession.csrf, 'x-forwarded-for': '192.0.2.26' },
      body: JSON.stringify({ email: support.email, password: 'ClaveDePrueba123!' }),
    });
    assert.equal(passwordLogin.status, 200);
    const passwordData = (await passwordLogin.json()).data;
    assert.equal(passwordData.requiresTotp, true);
    assert.equal(passwordData.needsSetup, false);
    assert.equal(passwordData.user, undefined);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    for (const key of ['session', 'user', 'emailVerification']) Object.defineProperty(prisma, key, { value: original[key], configurable: true });
    Object.defineProperty(prisma, '$transaction', { value: original.transaction, configurable: true });
    nodemailer.createTransport = original.transport;
    OAuth2Client.prototype.getToken = original.getToken;
    OAuth2Client.prototype.verifyIdToken = original.verify;
  }
});
