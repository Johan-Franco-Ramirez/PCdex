/* PCdex: Crea el cliente Prisma compartido y valida la presencia de secretos requeridos; los valores deben permanecer fuera del código. */
import 'dotenv/config';
export { prisma } from './prisma.js';
export const frontendOrigin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173';
/** Obtiene un secreto del entorno y exige una longitud mínima; no genera ni expone la clave. */
export function requiredSecret(name: string): string {
    const value = process.env[name];
    if (!value || value.length < 32)
        throw new Error(`${name} debe contener al menos 32 caracteres aleatorios.`);
    return value;
}
