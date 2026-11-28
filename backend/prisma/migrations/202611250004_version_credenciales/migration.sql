-- No desplegar en una base de trabajo sin revisar destino y respaldo recuperable.
ALTER TABLE `User` ADD COLUMN `credentialVersion` INTEGER NOT NULL DEFAULT 0;
