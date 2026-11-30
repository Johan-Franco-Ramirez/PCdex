// PCdex: Herramienta para crear o preparar una cuenta administrativa; requiere revisar el destino y preservar los datos de acceso.
import 'dotenv/config';
import { prisma } from '../src/config/database.js';
import { hashPassword } from '../src/modules/auth/crypto.js';
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(), password = process.env.ADMIN_PASSWORD;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length < 12 || password.length > 128)
    throw new Error('Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo 12 caracteres) solo para este comando.');
try {
    if (await prisma.user.findUnique({
        where: {
            email
        }
    }))
        throw new Error('La cuenta ya existe: no se cambian credenciales ni privilegios automáticamente.');
    await prisma.$transaction(async tx => {
        for (const name of ['USER', 'ADMIN']) await tx.role.upsert({ where: { name }, create: { name }, update: {} });
        await tx.user.create({
        data: {
            email, username: process.env.ADMIN_NAME ?? 'Administrador', passwordHash: await hashPassword(password), roles: {
                create: [{
                        roleName: 'USER'
                    }, {
                        roleName: 'ADMIN'
                    }]
            }
        }
        });
    });
    console.log('Administrador creado. Configura TOTP desde la pantalla de acceso.');
}
finally {
    await prisma.$disconnect();
}
