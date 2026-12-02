-- Tabla adicional para enlaces de recuperación de un solo uso.
-- No altera usuarios ni contraseñas existentes.
CREATE TABLE `PasswordReset` (
    `tokenHash` CHAR(64) NOT NULL,
    `userId` VARCHAR(60) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PasswordReset_userId_key`(`userId`),
    INDEX `PasswordReset_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `PasswordReset` ADD CONSTRAINT `PasswordReset_userId_fkey`
FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;
