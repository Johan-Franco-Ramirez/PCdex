-- CreateTable
CREATE TABLE `GoogleReauthProof` (
    `tokenHash` CHAR(64) NOT NULL,
    `sessionId` VARCHAR(200) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `GoogleReauthProof_sessionId_idx`(`sessionId`),
    INDEX `GoogleReauthProof_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `GoogleReauthProof` ADD CONSTRAINT `GoogleReauthProof_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `Session`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;
