/* PCdex: Agrupa operaciones criptográficas usadas por autenticación, contraseñas y TOTP. Cambiar claves puede afectar datos ya cifrados. */
import { createCipheriv, createDecipheriv, randomBytes, scrypt as scryptCallback, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import * as OTPAuth from 'otpauth';
import { verifyCompatiblePassword } from './password-compatibility.js';
import { ApiError } from '../../domain.js';
import { requiredSecret } from '../../config/database.js';
const scrypt = promisify(scryptCallback);
/** Deriva una huella de contraseña con sal para almacenarla sin guardar la contraseña original. */
export async function hashPassword(password: string) {
    const salt = randomBytes(16).toString('hex');
    const key = await scrypt(password, salt, 64) as Buffer;
    return `${salt}:${key.toString('hex')}`;
}
/** Comprueba una contraseña candidata contra la huella almacenada. */
export async function checkPassword(password: string, hash: string) {
    return verifyCompatiblePassword(password, hash);
}
/** Cifra datos sensibles utilizando la clave configurada para el segundo factor. */
export function encrypt(secret: string) {
    const key = createHash('sha256').update(requiredSecret('TOTP_ENCRYPTION_KEY')).digest(), iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data].map(x => x.toString('base64url')).join('.');
}
/** Descifra datos previamente protegidos; necesita la misma clave con la que se cifraron. */
export function decrypt(value: string) {
    const parts = value.split('.');
    if (parts.length !== 3 || parts.some(part => !/^[A-Za-z0-9_-]+$/.test(part))) throw new Error('Secreto cifrado inválido.');
    const iv = Buffer.from(parts[0]!, 'base64url'), tag = Buffer.from(parts[1]!, 'base64url'), data = Buffer.from(parts[2]!, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) throw new Error('Secreto cifrado inválido.');
    const decipher = createDecipheriv('aes-256-gcm', createHash('sha256').update(requiredSecret('TOTP_ENCRYPTION_KEY')).digest(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
/** Crea la configuración TOTP necesaria para vincular una aplicación de autenticación. */
export function newTotp(email: string) {
    return new OTPAuth.TOTP({
        issuer: 'PCdex', label: email, algorithm: 'SHA1', digits: 6, period: 30, secret: new OTPAuth.Secret({
            size: 20
        })
    });
}
/** Comprueba el código TOTP y obtiene el intervalo que permite impedir reutilizaciones. */
export function totpStep(secret: string, token: string) {
    if (!/^\d{6}$/.test(token))
        throw new ApiError(400, 'Código TOTP inválido.');
    const otp = new OTPAuth.TOTP({
        algorithm: 'SHA1', digits: 6, period: 30, secret: OTPAuth.Secret.fromBase32(secret)
    });
    const timestamp = Date.now(), delta = otp.validate({
        token, timestamp, window: 1
    });
    if (delta === null)
        throw new ApiError(401, 'Código TOTP inválido o caducado.');
    return BigInt(Math.floor(timestamp / 30000) + delta);
}
