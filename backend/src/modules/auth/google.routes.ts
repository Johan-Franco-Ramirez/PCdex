/* PCdex: Implementa el flujo OAuth de Google y valida la respuesta antes de asociar una sesión con un usuario. */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client, CodeChallengeMethod } from 'google-auth-library';
import { Prisma } from '@prisma/client';
import { Router, type Request, type Response } from 'express';
import { prisma, frontendOrigin, requiredSecret } from '../../config/database.js';
import { captchaConfig, expandedCaptchaEnabled, verifyCaptcha } from './captcha.service.js';
import {
    assertLegalConsentAccepted,
    createServerLegalConsent,
    legalStatusForSession,
} from './legal.js';
import { ApiError } from '../../domain.js';
import { object } from '../../validation.js';

export const googleAuth = Router();
const save = (req: Request) => new Promise<void>((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
const regenerate = (req: Request) => new Promise<void>((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
const front = (path: string) => `${frontendOrigin.replace(/\/$/, '')}/#/${path}`;
const fail = (res: Response, code: string) => res.redirect(303, front(`login?google_error=${code}`));

/** Comprueba si la configuración del cliente Google y su URL de retorno son utilizables. */
function config() {
    // La URL de retorno solo admite HTTPS o HTTP local, y debe apuntar al callback esperado.
    // Un valor ausente o inválido desactiva el flujo sin revelar credenciales al cliente.
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim();
    if (!clientId || !clientSecret || !redirectUri) return null;
    try {
        const uri = new URL(redirectUri);
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname);
        if ((uri.protocol !== 'https:' && !(uri.protocol === 'http:' && local)) ||
            uri.pathname !== '/api/auth/google/callback' || uri.search || uri.hash ||
            uri.username || uri.password) return null;
        return { clientId, clientSecret, redirectUri };
    } catch { return null; }
}

// El inicio protegido valida el reto y crea OAuth en la misma solicitud, sin poner el token en la URL.
async function beginGoogle(req: Request, res: Response, intent: string, asJson: boolean) {
    const settings = config();
    if (!settings) {
        if (asJson) throw new ApiError(503, 'El acceso con Google aún no está configurado.');
        return fail(res, 'no_configurado');
    }
    const setup = intent === 'crear_contrasena';
    const totpReauthentication = intent === 'configurar_2fa';
    if (setup || totpReauthentication) {
        const user = req.session.userId ? await prisma.user.findUnique({where:{id:req.session.userId},include:{roles:true,googleIdentity:true}}) : null;
        if (!user || (setup && user.passwordHash !== null) || !user.googleIdentity || (req.session.credentialVersion ?? 0) !== user.credentialVersion ||
            (user.roles.some(role=>role.roleName==='ADMIN') && (!setup || req.session.mfa !== true))) {
            if (asJson) throw new ApiError(403, 'No se puede confirmar esta cuenta con Google.');
            return res.redirect(303, front(setup ? 'profile?google_setup_error=no_disponible' : 'profile?google_2fa_error=no_disponible'));
        }
    }
    // state y nonce vinculan la respuesta al intento; PKCE protege el intercambio.
    const state = randomBytes(32).toString('hex');
    const nonce = randomBytes(32).toString('hex');
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    req.session.googleOAuth = { state, nonce, verifier, expiresAt: Date.now() + 10 * 60_000, mode:setup?'setup':totpReauthentication?'totp':'login', ...((setup || totpReauthentication)?{userId:req.session.userId}:{}) };
    await save(req);
    const client = new OAuth2Client({ clientId: settings.clientId, clientSecret: settings.clientSecret, redirectUri: settings.redirectUri });
    const url = client.generateAuthUrl({
        response_type: 'code', scope: ['openid', 'email', 'profile'], state, nonce,
        code_challenge: challenge, code_challenge_method: CodeChallengeMethod.S256, ...((setup || totpReauthentication)?{prompt:'login'}:{})
    });
    return asJson ? res.json({ success: true, data: { url } }) : res.redirect(302, url);
}

googleAuth.post('/google/prepare', async (req, res) => {
    const intent = req.body?.intent ?? '';
    if (!['', 'crear_contrasena', 'configurar_2fa'].includes(intent)) throw new ApiError(400, 'Solicitud de Google inválida.');
    await verifyCaptcha(req.body?.captchaToken, 'google');
    return beginGoogle(req, res, intent, true);
});

googleAuth.get('/google', async (req, res) => {
    if (expandedCaptchaEnabled() && (captchaConfig().required || captchaConfig().enabled)) return fail(res, 'captcha_requerido');
    const intent = typeof req.query.intent === 'string' ? req.query.intent : '';
    return beginGoogle(req, res, intent, false);
});

googleAuth.get('/google/callback', async (req, res) => {
    const settings = config();
    if (!settings) return fail(res, 'no_configurado');
    // Eliminar el intento antes de procesarlo evita que pueda reutilizarse el callback.
    const attempt = req.session.googleOAuth;
    delete req.session.googleOAuth;
    await save(req);
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!attempt || attempt.expiresAt < Date.now() || !/^[a-f0-9]{64}$/.test(state) ||
        !/^[a-f0-9]{64}$/.test(attempt.state) ||
        !timingSafeEqual(Buffer.from(state, 'hex'), Buffer.from(attempt.state, 'hex')))
        return fail(res, 'solicitud_invalida');
    if (!code || code.length > 4096) return fail(res, 'cancelado');
    try {
        const client = new OAuth2Client({ clientId: settings.clientId, clientSecret: settings.clientSecret, redirectUri: settings.redirectUri });
        const { tokens } = await client.getToken({ code, codeVerifier: attempt.verifier });
        if (!tokens.id_token) return fail(res, 'fallo');
        // Se comprueban la firma, el cliente previsto, el nonce y el correo verificado.
        const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: settings.clientId });
        const profile = ticket.getPayload();
        if (!profile || profile.nonce !== attempt.nonce || !profile.sub || profile.sub.length > 255 ||
            !profile.email || profile.email_verified !== true) return fail(res, 'fallo');
        const email = profile.email.trim().toLowerCase();
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 'fallo');
        if (attempt.mode === 'setup' || attempt.mode === 'totp') {
            const user = req.session.userId && req.session.userId === attempt.userId ? await prisma.user.findUnique({where:{id:req.session.userId},include:{googleIdentity:true,roles:true}}) : null;
            if (!user || (attempt.mode === 'setup' && user.passwordHash !== null) || user.googleIdentity?.googleSub !== profile.sub ||
                (req.session.credentialVersion ?? 0) !== user.credentialVersion ||
                (user.roles.some(role=>role.roleName==='ADMIN') && (attempt.mode !== 'setup' || req.session.mfa !== true)))
                return res.redirect(303, front(attempt.mode === 'setup' ? 'profile?google_setup_error=no_disponible' : 'profile?google_2fa_error=no_disponible'));
            const proof = randomBytes(32).toString('hex');
            const tokenHash = createHash('sha256').update(proof).digest('hex');
            await prisma.$transaction(async tx => {
                await tx.googleReauthProof.deleteMany({where:{sessionId:req.sessionID}});
                await tx.googleReauthProof.create({data:{tokenHash,sessionId:req.sessionID,expiresAt:new Date(Date.now()+5*60_000)}});
            });
            req.session.googleReauthProof = proof;
            await save(req);
            return res.redirect(303, front(attempt.mode === 'setup' ? 'profile?google_setup=1' : 'profile?google_2fa=1'));
        }
        async function promoteVerifiedSupport(
            tx: Prisma.TransactionClient,
            account: Prisma.UserGetPayload<{ include: { roles: true } }>,
            accountEmail: string,
        ) {
            if (accountEmail !== 'supportpcdex@gmail.com' || account.email.trim().toLowerCase() !== accountEmail ||
                account.roles.some(role => role.roleName === 'ADMIN')) return account;
            // No se concede el rol si no es posible proteger el segundo factor.
            requiredSecret('TOTP_ENCRYPTION_KEY');
            await tx.role.upsert({ where: { name: 'ADMIN' }, create: { name: 'ADMIN' }, update: {} });
            await tx.userRole.upsert({
                where: { userId_roleName: { userId: account.id, roleName: 'ADMIN' } },
                create: { userId: account.id, roleName: 'ADMIN' }, update: {},
            });
            return { ...account, roles: [...account.roles, { userId: account.id, roleName: 'ADMIN' }] };
        }
        const lookup = await prisma.$transaction(async tx => {
            const identity = await tx.googleIdentity.findUnique({
                where: { googleSub: profile.sub }, include: { user: { include: { roles: true } } }
            });
            if (identity) return { kind: 'existing' as const, user: await promoteVerifiedSupport(tx, identity.user, email) };
            if (await tx.user.findUnique({ where: { email } })) return { kind: 'conflict' as const };
            return { kind: 'needs_consent' as const };
        });
        if (lookup.kind === 'conflict') return fail(res, 'cuenta_existente');
        if (lookup.kind === 'needs_consent') {
            const name = (profile.name?.trim() || email.split('@')[0] || 'Usuario').slice(0, 80);
            await regenerate(req);
            req.session.csrf = randomBytes(32).toString('hex');
            req.session.pendingGoogleRegistration = {
                googleSub: profile.sub,
                email,
                name,
                expiresAt: Date.now() + 10 * 60_000,
            };
            await save(req);
            return res.redirect(303, front('login?google_consent=1'));
        }
        const existingUser = lookup.user;
        await regenerate(req);
        req.session.csrf = randomBytes(32).toString('hex');
        req.session.credentialVersion = existingUser.credentialVersion;
        if (existingUser.totpEnabled || existingUser.roles.some(role => role.roleName === 'ADMIN')) {
            req.session.pendingUserId = existingUser.id;
            req.session.pendingUntil = Date.now() + 5 * 60_000;
            await save(req);
            return res.redirect(303, front('login?mfa_pending=1'));
        }
        req.session.userId = existingUser.id;
        await save(req);
        return res.redirect(303, front('home'));
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            return fail(res, 'cuenta_existente');
        const maybeCode = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
            ? `:${error.code}` : '';
        const safeCode = error instanceof Error ? `${error.name}${maybeCode}` : 'UnknownError';
        const responseStatus = error && typeof error === 'object' && 'response' in error
            && error.response && typeof error.response === 'object' && 'status' in error.response
            && typeof error.response.status === 'number'
            ? ` status=${error.response.status}` : '';
        console.error(`No se pudo completar el acceso con Google: ${safeCode}${responseStatus}`);
        return fail(res, 'fallo');
    }
});

/** Completa el alta de una cuenta nueva con Google despues de aceptar los terminos y privacidad. */
googleAuth.post('/google/complete-registration', async (req, res) => {
    const v = object(req.body);
    assertLegalConsentAccepted(v);
    const pending = req.session.pendingGoogleRegistration;
    if (!pending || pending.expiresAt <= Date.now()) {
        delete req.session.pendingGoogleRegistration;
        throw new ApiError(400, 'La autorización de Google expiró o no está disponible. Inicia nuevamente el acceso con Google.');
    }

    let createdUser;
    try {
        createdUser = await prisma.$transaction(async tx => {
            if (await tx.googleIdentity.findUnique({ where: { googleSub: pending.googleSub } })
                || await tx.user.findUnique({ where: { email: pending.email } })) {
                return null;
            }
            const created = await tx.user.create({
                data: {
                    email: pending.email,
                    username: pending.name,
                    passwordHash: null,
                    roles: { create: { role: { connect: { name: 'USER' } } } },
                    googleIdentity: { create: { googleSub: pending.googleSub } },
                },
                include: { roles: true },
            });
            if (pending.email === 'supportpcdex@gmail.com'
                && created.email.trim().toLowerCase() === pending.email
                && !created.roles.some(role => role.roleName === 'ADMIN')) {
                requiredSecret('TOTP_ENCRYPTION_KEY');
                await tx.role.upsert({ where: { name: 'ADMIN' }, create: { name: 'ADMIN' }, update: {} });
                await tx.userRole.upsert({
                    where: { userId_roleName: { userId: created.id, roleName: 'ADMIN' } },
                    create: { userId: created.id, roleName: 'ADMIN' },
                    update: {},
                });
                return { ...created, roles: [...created.roles, { userId: created.id, roleName: 'ADMIN' }] };
            }
            return created;
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new ApiError(409, 'Ya existe una cuenta registrada con este correo.');
        }
        throw error;
    }

    if (!createdUser) {
        delete req.session.pendingGoogleRegistration;
        throw new ApiError(409, 'Ya existe una cuenta registrada con este correo.');
    }

    const consent = createServerLegalConsent('google_oauth', createdUser.id);
    await regenerate(req);
    req.session.csrf = randomBytes(32).toString('hex');
    req.session.credentialVersion = createdUser.credentialVersion;
    req.session.legalConsent = consent;

    const needsMfa = createdUser.totpEnabled || createdUser.roles.some(role => role.roleName === 'ADMIN');
    if (needsMfa) {
        req.session.pendingUserId = createdUser.id;
        req.session.pendingUntil = Date.now() + 5 * 60_000;
        await save(req);
        res.status(201).json({
            success: true,
            data: {
                user: null,
                pendingTotp: true,
                pendingTotpNeedsSetup: !createdUser.totpEnabled,
                csrfToken: req.session.csrf,
                legal: legalStatusForSession(consent, createdUser.id),
            },
        });
        return;
    }

    req.session.userId = createdUser.id;
    await save(req);
    res.status(201).json({
        success: true,
        data: {
            user: {
                id: createdUser.id,
                email: createdUser.email,
                username: createdUser.username,
                roles: createdUser.roles.map(role => role.roleName),
                mfa: false,
                hasPassword: false,
                secondFactorEnabled: createdUser.totpEnabled,
            },
            pendingTotp: false,
            csrfToken: req.session.csrf,
            legal: legalStatusForSession(consent, createdUser.id),
        },
    });
});
