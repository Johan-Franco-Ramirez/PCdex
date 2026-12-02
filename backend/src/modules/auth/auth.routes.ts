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
        id: user.id, email: user.email, username: user.username, roles: user.roles.map(x => x.roleName), mfa: req.session.mfa === true, hasPassword: user.passwordHash !== null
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
    res.json({
        success: true, data: {
            user: await userFor(req), csrfToken: req.session.csrf, pendingTotp: !!req.session.pendingUserId && !!req.session.pendingUntil && req.session.pendingUntil > Date.now(),
            emailVerificationRequired: process.env.REQUIRE_EMAIL_VERIFICATION === 'true'
        }
    });
});
auth.use(rateLimit({
    windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: {
        success: false, error: {
            message: 'Demasiados intentos. Inténtalo más tarde.'
        }
    }
}));
auth.use(googleAuth);
auth.post('/verification/email', async (req, res) => {
    if (process.env.REQUIRE_EMAIL_VERIFICATION !== 'true')
        throw new ApiError(503, 'La verificación por correo aún no está activada.');
    const normalized = email(object(req.body).email);
    await requestEmailCode(normalized);
    res.status(202).json({ success: true, data: { message: 'Si el correo puede registrarse, recibirás un código.' } });
});
auth.post('/register', async (req, res) => {
    const v = object(req.body);
    if ('roles' in v || 'role' in v)
        throw new ApiError(400, 'El registro público no admite roles.');
    const normalized = email(v.email), username = text(v.username, 'username', 80), pass = password(v.password);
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
    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true') {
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
    await regenerate(req);
    req.session.userId = user.id;
    req.session.credentialVersion = user.credentialVersion;
    req.session.csrf = randomBytes(32).toString('hex');
    await save(req);
    res.status(201).json({
        success: true, data: {
            user: await userFor(req), csrfToken: req.session.csrf
        }
    });
});
auth.post('/login', async (req, res) => {
    const v = object(req.body), normalized = email(v.email);
    if (typeof v.password !== 'string' || v.password.length < 8 || v.password.length > 128) throw new ApiError(400, 'Contraseña inválida.');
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
    if (user.roles.some(x => x.roleName === 'ADMIN')) {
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
    if (!user || (req.session.credentialVersion ?? 0) !== user.credentialVersion || !user.roles.some(x => x.roleName === 'ADMIN'))
        throw new ApiError(403, 'Acceso administrativo requerido.');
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
// La creación de contraseña requiere una reautenticación Google de un solo uso.
auth.post('/perfil/contrasena/crear', requireUser, async (req, res) => {
    const v = object(req.body);
    if (Object.keys(v).some(key => key !== 'newPassword')) throw new ApiError(400, 'Datos de contraseña inválidos.');
    const next = password(v.newPassword), proof = req.session.googleReauthProof;
    if (!proof || !/^[a-f0-9]{64}$/.test(proof)) throw new ApiError(403, 'Confirma tu cuenta con Google antes de crear una contraseña.');
    const user = await userFor(req);
    if (!user) throw new ApiError(401, 'Inicia sesión para continuar.');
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
    await regenerate(req);
    req.session.userId = current.id;
    req.session.credentialVersion = current.credentialVersion + 1;
    req.session.mfa = mfa;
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
        }, {isolationLevel:'Serializable'});
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            throw new ApiError(409, 'No se pudo actualizar la cuenta con esos datos.');
        throw error;
    }
    const mfa = req.session.mfa === true;
    await regenerate(req);
    req.session.userId = current.id;
    req.session.credentialVersion = current.credentialVersion + 1;
    req.session.mfa = mfa;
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
    const changed = await prisma.user.updateMany({
        where:{id:current.id,passwordHash:current.passwordHash,credentialVersion:current.credentialVersion},
        data:{passwordHash:nextHash,credentialVersion:{increment:1}},
    });
    if (changed.count !== 1) throw new ApiError(409, 'La cuenta cambió; vuelve a intentarlo.');
    const mfa = req.session.mfa === true;
    await regenerate(req);
    req.session.userId = current.id;
    req.session.credentialVersion = current.credentialVersion + 1;
    req.session.mfa = mfa;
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
