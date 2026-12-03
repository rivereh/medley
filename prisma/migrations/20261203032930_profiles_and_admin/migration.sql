-- CreateTable
CREATE TABLE "AppConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "adminPasswordHash" TEXT,
    "sessionSecret" TEXT NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#00c030',
    "avatarUrl" TEXT,
    "ratingScale" TEXT NOT NULL DEFAULT 'FIVE_STARS',
    "hiddenListTypes" TEXT NOT NULL DEFAULT '',
    "hiddenGridTypes" TEXT NOT NULL DEFAULT '',
    "achievementGlow" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("achievementGlow", "avatarUrl", "createdAt", "hiddenGridTypes", "hiddenListTypes", "id", "ratingScale", "username") SELECT "achievementGlow", "avatarUrl", "createdAt", "hiddenGridTypes", "hiddenListTypes", "id", "ratingScale", "username" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- The original single user becomes the first profile.
UPDATE "User" SET "username" = 'Main' WHERE "username" = 'me';
