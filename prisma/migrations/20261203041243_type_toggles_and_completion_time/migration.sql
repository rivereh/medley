-- AlterTable
ALTER TABLE "Entry" ADD COLUMN "completedAt" DATETIME;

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
    "disabledTypes" TEXT NOT NULL DEFAULT '',
    "keepDisabledCompleted" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("achievementGlow", "avatarUrl", "color", "createdAt", "hiddenGridTypes", "hiddenListTypes", "id", "ratingScale", "username") SELECT "achievementGlow", "avatarUrl", "color", "createdAt", "hiddenGridTypes", "hiddenListTypes", "id", "ratingScale", "username" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
