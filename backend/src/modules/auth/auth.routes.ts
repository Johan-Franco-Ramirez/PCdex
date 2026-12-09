/* PCdex: Define los flujos de registro, sesión, acceso con contraseña y segundo factor; también conecta los proveedores adicionales. */
import { Router, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ApiError } from '../../domain.js';
import { object, text } from '../../validation.js';
import { hashPassword, checkPassword, encrypt, decrypt, newTotp, totpStep } from './crypto.js';
import { googleAuth } from './google.routes.js';
import { requestEmailCode, reserveEmailCode } from './email-verification.js';
import { cookieSecureFlag } from './session.js';
import { captchaConfig, verifyAdditionalCaptcha, verifyLoginCaptcha } from './captcha.service.js';
import {
    assertLegalConsentAccepted,
    createServerLegalConsent,
    legalStatusForSession,
} from './legal.js';
import { consumePasswordReset, GENERIC_RESPONSE, requestPasswordReset } from './password-reset.js';
/** Obtiene el usuario correspondiente a la sesión y devuelve los datos necesarios para autorización. */
export async function userFor(req: Request) {
    const userId = req.session.userId;
    if (!userId)
        return null;
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        }, include: {
            roles: true
        }
    });
    if (!user || (req.session.credentialVersion ?? 0) !== user.credentialVersion)
        return null;
    return {
        id: user.id, email: user.email, username: user.username, roles: user.roles.map(x => x.roleName), mfa: req.session.mfa === true, hasPassword: user.passwordHash !== null, secondFactorEnabled: user.totpEnabled
    };
}
export const requireUser: RequestHandler = async (req, _res, next) => {
    if (!await userFor(req))
        throw new ApiError(401, 'Inicia sesión para continuar.');
    next();
};
export const requireAdmin: RequestHandler = async (req, _res, next) => {
    const user = await userFor(req);
    if (!user)
        throw new ApiError(401, 'Inicia sesión para continuar.');
    if (!user.roles.includes('ADMIN') || !user.mfa)
        throw new ApiError(403, 'Se requiere un administrador con segundo factor verificado.');
    next();
};
const regenerate = (req: Request) => new Promise<void>((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
const save = (req: Request) => new Promise<void>((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
/** Normaliza y valida un correo antes de usarlo en los flujos de autenticación. */
function email(value: unknown) {
    const result = text(value, 'email', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
        throw new ApiError(400, 'Correo inválido.');
    return result;
}
/** Comprueba las restricciones de longitud de una contraseña recibida. */
function password(value: unknown) {
    if (typeof value !== 'string' || value.length < 12 || value.length > 128)
        throw new ApiError(400, 'La contraseña debe tener entre 12 y 128 caracteres.');
    if (!/\S/u.test(value))
        throw new ApiError(400, 'La contraseña no puede contener solo espacios.');
    return value;
}
export const auth = Router();
auth.get('/session', async (req, res) => {
    req.session.csrf ??= randomBytes(32).toString('hex');
    const activeUser = await userFor(req);
    const pendingTotp = !!req.session.pendingUserId && !!req.session.pendingUntil && req.session.pendingUntil > Date.now();
    const pendingUser = pendingTotp ? await pending(req) : null;
    const pendingGoogleRaw = req.session.pendingGoogleRegistration;
    const pendingGoogleConsent = pendingGoogleRaw && pendingGoogleRaw.expiresAt > Date.now()
        ? { email: pendingGoogleRaw.email, name: pendingGoogleRaw.name }
        : null;
    res.json({
        success: true, data: {
            user: activeUser,
            csrfToken: req.session.csrf,
            pendingTotp,
            pendingTotpNeedsSetup: !!pendingUser && !pendingUser.totpEnabled,
            emailVerificationRequired: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
            pendingGoogleConsent,
            legal: legalStatusForSession(req.session.legalConsent, activeUser?.id ?? null),
        }
    });
});
auth.get('/legal/status', async (req, res) => {
    const activeUser = await userFor(req);
    res.json({
        success: true,
        data: legalStatusForSession(req.session.legalConsent, activeUser?.id ?? null),
    });
});
auth.post('/legal/accept', requireUser, async (req, res) => {
    const v = object(req.body);
    assertLegalConsentAccepted(v);
    const activeUser = await userFor(req);
    if (!activeUser) throw new ApiError(401, 'Inicia sesión para continuar.');
    const consent = createServerLegalConsent('profile_update', activeUser.id);
    req.session.legalConsent = consent;
    await save(req);
    res.json({
        success: true,
        data: legalStatusForSession(consent, activeUser.id),
    });
});
auth.get('/captcha/config', (_req, res) => {
    res.json({ success: true, data: captchaConfig() });
});
auth.use(rateLimit({
    windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: {
        success: false, error: {
            message: 'Demasiados intentos. Inténtalo más tarde.'
        }
    }
}));
auth.use(googleAuth);
const passwordResetRequestLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { success: false, error: { message: 'Demasiadas solicitudes. Inténtalo más tarde.' } },
});
const passwordResetConfirmLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { success: false, error: { message: 'Demasiados intentos. Inténtalo más tarde.' } },
});
auth.post('/password-reset/request', passwordResetRequestLimit, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => !['email', 'captchaToken'].includes(key))) throw new ApiError(400, 'Datos de recuperación inválidos.');
    const normalized = email(v.email);
    await verifyAdditionalCaptcha(v.captchaToken, 'recovery');
    void requestPasswordReset(normalized).catch(() => {
        // No registrar correo, token ni detalles SMTP; la respuesta pública es uniforme.
        console.error('No se pudo procesar una solicitud de recuperación de contraseña.');
    });
    res.status(202).json({ success: true, data: { message: GENERIC_RESPONSE } });
});
auth.post('/password-reset/confirm', passwordResetConfirmLimit, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => !['token', 'newPassword', 'captchaToken'].includes(key)))
        throw new ApiError(400, 'Datos de recuperación inválidos.');
    const nextPassword = password(v.newPassword);
    await verifyAdditionalCaptcha(v.captchaToken, 'recovery');
    await consumePasswordReset(v.token, nextPassword);
    res.json({ success: true, data: { message: 'Tu contraseña cambió. Ya puedes iniciar sesión.' } });
});
auth.post('/verification/email', async (req, res) => {
    if (process.env.REQUIRE_EMAIL_VERIFICATION !== 'true')
        throw new ApiError(503, 'La verificación por correo aún no está activada.');
    const value = object(req.body);
    const normalized = email(value.email);
    await verifyAdditionalCaptcha(value.captchaToken, 'register');
    await requestEmailCode(normalized);
    req.session.registerCaptchaProof = { email: normalized, expiresAt: Date.now() + 15 * 60_000 };
    await save(req);
    res.status(202).json({
        success: true,
        data: { message: 'Si el correo puede registrarse, recibirás un código.', captchaVerifiedForRegister: true }
    });
});
auth.post('/register', async (req, res) => {
    const v = object(req.body);
    if ('roles' in v || 'role' in v)
        throw new ApiError(400, 'El registro público no admite roles.');
    const normalized = email(v.email), username = text(v.username, 'username', 80), pass = password(v.password);
    assertLegalConsentAccepted(v);
    const emailVerificationEnabled = process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
    const sessionProof = req.session.registerCaptchaProof;
    const hasValidSessionCaptcha = emailVerificationEnabled
        && !!sessionProof
        && sessionProof.email === normalized
        && sessionProof.expiresAt > Date.now();
    if (!hasValidSessionCaptcha) {
        await verifyAdditionalCaptcha(v.captchaToken, 'register');
    }
    delete req.session.registerCaptchaProof;
    if (await prisma.user.findUnique({
        where: {
            email: normalized
        }
    }))
        throw new ApiError(409, 'No se pudo registrar la cuenta con esos datos.');
    const passwordHash = await hashPassword(pass);
    const userData = {
        email: normalized, username, passwordHash,
        roles: { create: { role: { connect: { name: 'USER' } } } }
    };
    let user;
    if (emailVerificationEnabled) {
        const challengeHash = await reserveEmailCode(normalized, v.codigo);
        user = await prisma.$transaction(async tx => {
            const consumed = await tx.emailVerification.deleteMany({
                where: { email: normalized, codeHash: challengeHash, expiresAt: { gt: new Date() }, attempts: { lte: 5 } }
            });
            if (consumed.count !== 1) throw new ApiError(400, 'El código ya fue utilizado o venció.');
            return tx.user.create({ data: userData });
        });
    } else {
        user = await prisma.user.create({ data: userData });
    }
    const consent = createServerLegalConsent('register', user.id);
    await regenerate(req);
    req.session.userId = user.id;
    req.session.credentialVersion = user.credentialVersion;
    req.session.legalConsent = consent;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.status(201).json({
        success: true, data: {
            user: await userFor(req),
            csrfToken: req.session.csrf,
            legal: legalStatusForSession(consent, user.id),
        }
    });
});
auth.post('/login', async (req, res) => {
    const v = object(req.body), normalized = email(v.email);
    if (Object.keys(v).some(key => !['email', 'password', 'captchaToken'].includes(key)))
        throw new ApiError(400, 'Datos de acceso inválidos.');
    if (typeof v.password !== 'string' || v.password.length < 8 || v.password.length > 128) throw new ApiError(400, 'Contraseña inválida.');
    await verifyLoginCaptcha(v.captchaToken);
    const pass = v.password;
    const user = await prisma.user.findUnique({
        where: {
            email: normalized
        }, include: {
            roles: true
        }
    });
    const fallback = '00000000000000000000000000000000:' + Buffer.alloc(64).toString('hex');
    const valid = await checkPassword(pass, user?.passwordHash ?? fallback);
    if (!user || !user.passwordHash || !valid)
        throw new ApiError(401, 'Correo o contraseña incorrectos.');
    await regenerate(req);
    req.session.csrf = randomBytes(32).toString('hex');
    req.session.credentialVersion = user.credentialVersion;
    if (user.roles.some(x => x.roleName === 'ADMIN') || user.totpEnabled) {
        req.session.pendingUserId = user.id;
        req.session.pendingUntil = Date.now() + 5 * 60000;
        await save(req);
        res.json({
            success: true, data: {
                requiresTotp: true, needsSetup: !user.totpEnabled, csrfToken: req.session.csrf
            }
        });
        return;
    }
    req.session.userId = user.id;
    req.session.credentialVersion = user.credentialVersion;
    await save(req);
    res.json({
        success: true, data: {
            user: await userFor(req), csrfToken: req.session.csrf
        }
    });
});
/** Obtiene el usuario que tiene un segundo factor pendiente y comprueba su vigencia. */
async function pending(req: Request) {
    if (!req.session.pendingUserId || !req.session.pendingUntil || req.session.pendingUntil < Date.now())
        throw new ApiError(401, 'Vuelve a iniciar sesión para verificar el segundo factor.');
    const user = await prisma.user.findUnique({
        where: {
            id: req.session.pendingUserId
        }, include: {
            roles: true
        }
    });
    if (!user || (req.session.credentialVersion ?? 0) !== user.credentialVersion ||
        (!user.roles.some(x => x.roleName === 'ADMIN') && !user.totpEnabled))
        throw new ApiError(403, 'El segundo factor no está habilitado para esta sesión.');
    return user;
}
auth.post('/totp/setup', async (req, res) => {
    const user = await pending(req);
    if (user.totpEnabled)
        throw new ApiError(409, 'El segundo factor ya está configurado.');
    if (!user.totpSecret) {
        const otp = newTotp(user.email);
        await prisma.user.updateMany({
            where: {
                id: user.id, totpSecret: null, totpEnabled: false
            }, data: {
                totpSecret: encrypt(otp.secret.base32)
            }
        });
    }
    const current = await prisma.user.findUniqueOrThrow({
        where: {
            id: user.id
        }
    });
    const secret = decrypt(current.totpSecret!);
    const otp = newTotp(user.email);
    otp.secret = (await import('otpauth')).Secret.fromBase32(secret);
    res.json({
        success: true, data: {
            secret, uri: otp.toString()
        }
    });
});
auth.post('/totp/verify', async (req, res) => {
    const user = await pending(req);
    if (!user.totpSecret)
        throw new ApiError(400, 'Configura primero el segundo factor.');
    const step = totpStep(decrypt(user.totpSecret), text(object(req.body).code, 'code', 6));
    const result = await prisma.user.updateMany({
        where: {
            id: user.id, lastTotpStep: {
                lt: step
            }
        }, data: {
            lastTotpStep: step, totpEnabled: true
        }
    });
    if (result.count !== 1)
        throw new ApiError(401, 'El código ya fue utilizado; espera el siguiente.');
    await regenerate(req);
    req.session.userId = user.id;
    req.session.credentialVersion = user.credentialVersion;
    req.session.mfa = true;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.json({
        success: true, data: {
            user: await userFor(req), csrfToken: req.session.csrf
        }
    });
});
const totpActionLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { success: false, error: { message: 'Demasiados intentos de segundo factor. Inténtalo más tarde.' } },
});
const reauthenticationProofHash = (proof: unknown) => typeof proof === 'string' && /^[a-f0-9]{64}$/.test(proof)
    ? createHash('sha256').update(proof).digest('hex') : null;
async function consumeGoogleReauthentication(req: Request) {
    const tokenHash = reauthenticationProofHash(req.session.googleReauthProof);
    if (!tokenHash) throw new ApiError(403, 'Confirma tu cuenta de Google antes de continuar.');
    const consumed = await prisma.googleReauthProof.deleteMany({ where: { tokenHash, sessionId: req.sessionID, expiresAt: { gt: new Date() } } });
    if (consumed.count !== 1) throw new ApiError(403, 'La confirmación de Google venció o ya fue utilizada.');
    delete req.session.googleReauthProof;
}
async function profileTotpUser(req: Request) {
    const user = await userFor(req);
    if (!user) throw new ApiError(401, 'Inicia sesión para continuar.');
    if (user.roles.includes('ADMIN')) throw new ApiError(403, 'El segundo factor administrativo se gestiona durante el acceso.');
    return prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { roles: true } });
}
auth.get('/perfil/totp', requireUser, async (req, res) => {
    const user = await profileTotpUser(req);
    const linkedGoogle = await prisma.googleIdentity.findUnique({ where: { userId: user.id }, select: { userId: true } });
    res.json({ success: true, data: { enabled: user.totpEnabled, hasPassword: user.passwordHash !== null, googleConnected: !!linkedGoogle } });
});
auth.post('/perfil/totp/setup', requireUser, totpActionLimit, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => key !== 'currentPassword')) throw new ApiError(400, 'Datos de verificación inválidos.');
    const user = await profileTotpUser(req);
    if (user.totpEnabled) throw new ApiError(409, 'El segundo factor ya está activo.');
    if (user.passwordHash) {
        if (typeof v.currentPassword !== 'string' || !await checkPassword(v.currentPassword, user.passwordHash))
            throw new ApiError(401, 'La contraseña actual es incorrecta.');
    } else {
        await consumeGoogleReauthentication(req);
    }
    if (!user.totpSecret) {
        const otp = newTotp(user.email);
        await prisma.user.updateMany({ where: { id: user.id, totpSecret: null, totpEnabled: false }, data: { totpSecret: encrypt(otp.secret.base32) } });
    }
    const current = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (current.totpEnabled || !current.totpSecret) throw new ApiError(409, 'No se pudo iniciar la configuración. Vuelve a intentarlo.');
    const secret = decrypt(current.totpSecret), otp = newTotp(user.email);
    otp.secret = (await import('otpauth')).Secret.fromBase32(secret);
    res.json({ success: true, data: { secret, uri: otp.toString() } });
});
auth.post('/perfil/totp/confirm', requireUser, totpActionLimit, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => key !== 'code')) throw new ApiError(400, 'Datos de verificación inválidos.');
    const user = await profileTotpUser(req);
    if (user.totpEnabled || !user.totpSecret) throw new ApiError(409, 'Inicia primero la configuración del segundo factor.');
    const step = totpStep(decrypt(user.totpSecret), text(v.code, 'code', 6));
    const changed = await prisma.user.updateMany({
        where: { id: user.id, totpSecret: user.totpSecret, totpEnabled: false, lastTotpStep: { lt: step }, credentialVersion: user.credentialVersion },
        data: { totpEnabled: true, lastTotpStep: step, credentialVersion: { increment: 1 } },
    });
    if (changed.count !== 1) throw new ApiError(409, 'La configuración cambió o el código ya se utilizó. Espera el siguiente código.');
    await regenerate(req);
    req.session.userId = user.id;
    req.session.credentialVersion = user.credentialVersion + 1;
    req.session.mfa = true;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.json({ success: true, data: { user: await userFor(req), csrfToken: req.session.csrf } });
});
auth.post('/perfil/totp/disable', requireUser, totpActionLimit, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => !['currentPassword', 'code'].includes(key))) throw new ApiError(400, 'Datos de verificación inválidos.');
    const user = await profileTotpUser(req);
    if (!user.totpEnabled || !user.totpSecret) throw new ApiError(409, 'El segundo factor no está activo.');
    if (user.passwordHash) {
        if (typeof v.currentPassword !== 'string' || !await checkPassword(v.currentPassword, user.passwordHash))
            throw new ApiError(401, 'La contraseña actual es incorrecta.');
    } else if (typeof req.session.googleReauthProof !== 'string') {
        throw new ApiError(403, 'Confirma tu cuenta de Google antes de continuar.');
    }
    const step = totpStep(decrypt(user.totpSecret), text(v.code, 'code', 6));
    if (!user.passwordHash) await consumeGoogleReauthentication(req);
    const changed = await prisma.user.updateMany({
        where: { id: user.id, totpSecret: user.totpSecret, totpEnabled: true, lastTotpStep: { lt: step }, credentialVersion: user.credentialVersion },
        data: { totpSecret: null, totpEnabled: false, lastTotpStep: step, credentialVersion: { increment: 1 } },
    });
    if (changed.count !== 1) throw new ApiError(409, 'La cuenta cambió o el código ya se utilizó. Espera el siguiente código.');
    await regenerate(req);
    req.session.userId = user.id;
    req.session.credentialVersion = user.credentialVersion + 1;
    req.session.mfa = false;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.json({ success: true, data: { user: await userFor(req), csrfToken: req.session.csrf } });
});
// La creación de contraseña requiere una reautenticación Google de un solo uso.
auth.post('/perfil/contrasena/crear', requireUser, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => key !== 'newPassword')) throw new ApiError(400, 'Datos de contraseña inválidos.');
    const next = password(v.newPassword), proof = req.session.googleReauthProof;
    if (!proof || !/^[a-f0-9]{64}$/.test(proof)) throw new ApiError(403, 'Confirma tu cuenta con Google antes de crear una contraseña.');
    const user = await userFor(req);
    if (!user) throw new ApiError(401, 'Inicia sesión para continuar.');
      if (user.roles.includes('ADMIN') && !user.mfa) throw new ApiError(403, 'Se requiere el segundo factor administrativo.');
    const current = await prisma.user.findUnique({where:{id:user.id}});
    if (!current || current.passwordHash !== null) throw new ApiError(409, 'La cuenta ya tiene contraseña o cambió.');
    const hash = await hashPassword(next), tokenHash = createHash('sha256').update(proof).digest('hex');
    await prisma.$transaction(async tx => {
        const consumed = await tx.googleReauthProof.deleteMany({where:{tokenHash,sessionId:req.sessionID,expiresAt:{gt:new Date()}}});
        if (consumed.count !== 1) throw new ApiError(403, 'La verificación de Google venció o ya se utilizó.');
        const updated = await tx.user.updateMany({where:{id:current.id,passwordHash:null,credentialVersion:current.credentialVersion},data:{passwordHash:hash,credentialVersion:{increment:1}}});
        if (updated.count !== 1) throw new ApiError(409, 'La cuenta cambió; vuelve a intentarlo.');
    }, {isolationLevel:'Serializable'});
    const mfa = req.session.mfa === true;
    const prevConsent = req.session.legalConsent?.userId === current.id ? req.session.legalConsent : undefined;
    await regenerate(req);
    req.session.userId = current.id;
    req.session.credentialVersion = current.credentialVersion + 1;
    req.session.mfa = mfa;
    if (prevConsent) req.session.legalConsent = prevConsent;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.json({success:true,data:{user:await userFor(req),csrfToken:req.session.csrf}});
});
// El correo nuevo se confirma antes de modificar la cuenta autenticada.
auth.patch('/perfil/correo', requireUser, async (req, res) => {
    if (process.env.REQUIRE_EMAIL_VERIFICATION !== 'true')
        throw new ApiError(503, 'La verificación por correo aún no está activada.');
    const v = object(req.body);
    if (Object.keys(v).some(key => !['email', 'currentPassword', 'codigo'].includes(key)))
        throw new ApiError(400, 'Datos del correo inválidos.');
    const nextEmail = email(v.email);
    if (typeof v.currentPassword !== 'string' || v.currentPassword.length < 8 || v.currentPassword.length > 128)
        throw new ApiError(400, 'La contraseña actual no es válida.');
    const currentUser = await userFor(req);
    if (!currentUser) throw new ApiError(401, 'Inicia sesión para continuar.');
    if (nextEmail === currentUser.email) throw new ApiError(400, 'El correo es igual al actual.');
    const current = await prisma.user.findUnique({where:{id:currentUser.id}});
    if (!current?.passwordHash || !await checkPassword(v.currentPassword, current.passwordHash))
        throw new ApiError(401, 'No se pudo verificar la contraseña actual.');
    const challengeHash = await reserveEmailCode(nextEmail, v.codigo);
    try {
        await prisma.$transaction(async tx => {
            const consumed = await tx.emailVerification.deleteMany({where:{email:nextEmail,codeHash:challengeHash,expiresAt:{gt:new Date()},attempts:{lte:5}}});
            if (consumed.count !== 1) throw new ApiError(400, 'El código ya fue utilizado o venció.');
            const changed = await tx.user.updateMany({
                where:{id:current.id,email:current.email,passwordHash:current.passwordHash,credentialVersion:current.credentialVersion},
                data:{email:nextEmail,credentialVersion:{increment:1}},
            });
            if (changed.count !== 1) throw new ApiError(409, 'La cuenta cambió; vuelve a intentarlo.');
            // Los enlaces enviados al correo anterior dejan de ser válidos con el cambio.
            await tx.passwordReset.deleteMany({where:{userId:current.id}});
        }, {isolationLevel:'Serializable'});
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            throw new ApiError(409, 'No se pudo actualizar la cuenta con esos datos.');
        throw error;
    }
    const mfa = req.session.mfa === true;
    const prevConsent = req.session.legalConsent?.userId === current.id ? req.session.legalConsent : undefined;
    await regenerate(req);
    req.session.userId = current.id;
    req.session.credentialVersion = current.credentialVersion + 1;
    req.session.mfa = mfa;
    if (prevConsent) req.session.legalConsent = prevConsent;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.json({success:true,data:{user:await userFor(req),csrfToken:req.session.csrf}});
});
// Al cambiar la contraseña se incrementa la versión y se invalidan sesiones antiguas.
auth.patch('/perfil/contrasena', requireUser, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => !['currentPassword', 'newPassword'].includes(key)))
        throw new ApiError(400, 'Datos de contraseña inválidos.');
    if (typeof v.currentPassword !== 'string' || v.currentPassword.length < 8 || v.currentPassword.length > 128)
        throw new ApiError(400, 'La contraseña actual no es válida.');
    const next = password(v.newPassword);
    if (next === v.currentPassword) throw new ApiError(400, 'La contraseña nueva debe ser distinta.');
    const currentUser = await userFor(req);
    if (!currentUser) throw new ApiError(401, 'Inicia sesión para continuar.');
    const current = await prisma.user.findUnique({where:{id:currentUser.id}});
    if (!current?.passwordHash || !await checkPassword(v.currentPassword, current.passwordHash))
        throw new ApiError(401, 'No se pudo verificar la contraseña actual.');
    const nextHash = await hashPassword(next);
    await prisma.$transaction(async tx => {
        const changed = await tx.user.updateMany({
            where:{id:current.id,passwordHash:current.passwordHash,credentialVersion:current.credentialVersion},
            data:{passwordHash:nextHash,credentialVersion:{increment:1}},
        });
        if (changed.count !== 1) throw new ApiError(409, 'La cuenta cambió; vuelve a intentarlo.');
        // Revoca de forma atómica los enlaces emitidos antes de esta contraseña.
        await tx.passwordReset.deleteMany({where:{userId:current.id}});
    }, {isolationLevel:'Serializable'});
    const mfa = req.session.mfa === true;
    const prevConsent = req.session.legalConsent?.userId === current.id ? req.session.legalConsent : undefined;
    await regenerate(req);
    req.session.userId = current.id;
    req.session.credentialVersion = current.credentialVersion + 1;
    req.session.mfa = mfa;
    if (prevConsent) req.session.legalConsent = prevConsent;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.json({success:true,data:{ok:true,csrfToken:req.session.csrf}});
});
auth.post('/logout', async (req, res) => {
    await new Promise<void>((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
    res.clearCookie('pcdex.sid', {
        path: '/', httpOnly: true, sameSite: 'lax', secure: cookieSecureFlag()
    });
    res.json({
        success: true, data: {
            loggedOut: true
        }
    });
});
