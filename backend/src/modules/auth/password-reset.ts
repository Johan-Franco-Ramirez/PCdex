/* PCdex: Emite y consume enlaces de recuperación de contraseña de un solo uso. */
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import nodemailer from 'nodemailer';
import { prisma } from '../../config/database.js';
import { ApiError } from '../../domain.js';
import { hashPassword } from './crypto.js';

const TOKEN_TTL_MS = 30 * 60_000;
const REQUEST_COOLDOWN_MS = 60_000;
const GENERIC_RESPONSE = 'Si existe una cuenta con contraseña asociada a ese correo, recibirás un enlace para restablecerla.';
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

function mailTransport() {
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASSWORD;
    if (!user || !pass) return null;
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE !== 'false';
    return {
        user,
        transport: nodemailer.createTransport({
            host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
            port: Number.isInteger(port) && port > 0 ? port : 465,
            secure,
            requireTLS: !secure,
            auth: { user, pass },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 15_000,
        }),
    };
}

/** Solicita recuperación sin revelar si el correo tiene cuenta local. */
export async function requestPasswordReset(email: string): Promise<void> {
    const mail = mailTransport();
    if (!mail) return;

    const now = new Date();
    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(token);
    const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS);
    let userId: string | null;
    try {
        // Reserva y comprueba el correo en una sola transacción para evitar emitir
        // enlaces después de un cambio concurrente de contraseña o dirección.
        userId = await prisma.$transaction(async tx => {
            const user = await tx.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
            if (!user?.passwordHash) return null;
            const existing = await tx.passwordReset.findUnique({ where: { userId: user.id }, select: { createdAt: true } });
            if (existing && existing.createdAt.getTime() > now.getTime() - REQUEST_COOLDOWN_MS) return null;
            if (existing) {
                const reserved = await tx.passwordReset.updateMany({
                    where: { userId: user.id, createdAt: { lte: new Date(now.getTime() - REQUEST_COOLDOWN_MS) } },
                    data: { tokenHash, createdAt: now, expiresAt },
                });
                if (reserved.count !== 1) return null;
            } else {
                await tx.passwordReset.create({ data: { userId: user.id, tokenHash, createdAt: now, expiresAt } });
            }
            return user.id;
        }, { isolationLevel: 'Serializable' });
    } catch (error) {
        // Dos solicitudes concurrentes pueden competir por la misma reserva.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return;
        throw error;
    }
    if (!userId) return;
    const frontendUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:8081');
    frontendUrl.hash = `/login?reset_token=${encodeURIComponent(token)}`;
    try {
        await mail.transport.sendMail({
            from: mail.user,
            to: email,
            subject: 'Restablece tu contraseña de PCdex',
            text: `Recibimos una solicitud para cambiar tu contraseña de PCdex. Abre este enlace dentro de los próximos 30 minutos:\n\n${frontendUrl.toString()}\n\nSi no solicitaste el cambio, ignora este mensaje.`,
        });
    } catch (error) {
        await prisma.passwordReset.deleteMany({ where: { userId, tokenHash } });
        throw error;
    } finally {
        mail.transport.close();
    }
}

/** Consume el token de forma atómica, cambia la contraseña y revoca sesiones previas. */
export async function consumePasswordReset(token: unknown, newPassword: string): Promise<void> {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token))
        throw new ApiError(400, 'El enlace de recuperación no es válido o ya venció.');

    const tokenHash = hashToken(token);
    const now = new Date();
    const reset = await prisma.passwordReset.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, email: true, credentialVersion: true } } },
    });
    if (!reset || reset.expiresAt <= now)
        throw new ApiError(400, 'El enlace de recuperación no es válido o ya venció.');

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction(async tx => {
        const consumed = await tx.passwordReset.deleteMany({
            where: { tokenHash, userId: reset.userId, expiresAt: { gt: now } },
        });
        if (consumed.count !== 1)
            throw new ApiError(400, 'El enlace de recuperación no es válido o ya venció.');

        const updated = await tx.user.updateMany({
            where: { id: reset.userId, credentialVersion: reset.user.credentialVersion, passwordHash: { not: null } },
            data: { passwordHash, credentialVersion: { increment: 1 } },
        });
        if (updated.count !== 1)
            throw new ApiError(400, 'No se pudo cambiar la contraseña. Solicita un enlace nuevo.');
    }, { isolationLevel: 'Serializable' });

    const mail = mailTransport();
    if (!mail) return;
    try {
        await mail.transport.sendMail({
            from: mail.user,
            to: reset.user.email,
            subject: 'Tu contraseña de PCdex cambió',
            text: 'La contraseña de tu cuenta de PCdex acaba de cambiar. Si no reconoces este cambio, contacta al equipo de soporte.',
        });
    } catch {
        // El cambio ya se confirmó; el aviso no debe convertirlo en un error aparente.
    } finally {
        mail.transport.close();
    }
}

export { GENERIC_RESPONSE };
