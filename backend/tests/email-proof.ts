import { createHmac, randomInt } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

// Simula un código entregado por correo sin depender de Gmail durante las pruebas.
export async function emailProof(prisma: PrismaClient, email: string, expires = Date.now() + 60000) {
 const codigo = randomInt(0,1_000_000).toString().padStart(6,'0');
 assertIsolatedDatabase();
 const secret=process.env.EMAIL_CODE_SECRET;
 if(!secret || secret.length<32) throw new Error('Falta la clave ficticia de la prueba.');
 const codeHash=createHmac('sha256',secret).update(`${email}:${codigo}`).digest('hex');
 await prisma.emailVerification.upsert({where:{email},create:{email,codeHash,expiresAt:new Date(expires)},update:{codeHash,expiresAt:new Date(expires),attempts:0}});
 return codigo;
}

// Las pruebas que insertan o modifican cuentas nunca apuntan a la base de trabajo.
export function assertIsolatedDatabase() {
 if(process.env.PCDEX_PASSWORD_TEST_ISOLATED!=='yes' || !process.env.DATABASE_URL || process.env.DATABASE_URL!==process.env.TEST_DATABASE_URL) throw new Error('Se requiere la base MySQL temporal de prueba.');
 const destination=new URL(process.env.DATABASE_URL);
 if(!/^pcdex-pass-db-[a-f0-9]+$/.test(destination.hostname) || !/^\/pcdex_test_[a-f0-9]+$/.test(destination.pathname)) throw new Error('El destino no corresponde a una base temporal.');
}
