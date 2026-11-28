import { scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

/** Comprueba los formatos históricos sin transformar ni registrar la contraseña. */
export async function verifyCompatiblePassword(password: string, storedHash: string): Promise<boolean> {
    if (typeof password !== 'string' || password.length > 128 || typeof storedHash !== 'string') return false;
    const match = /^(?:scrypt:)?([0-9a-f]{32}):([0-9a-f]{128})$/i.exec(storedHash);
    if (!match?.[1] || !match[2]) return false;
    const expected = Buffer.from(match[2], 'hex');
    const actual = await scrypt(password, match[1], expected.length) as Buffer;
    return timingSafeEqual(expected, actual);
}
