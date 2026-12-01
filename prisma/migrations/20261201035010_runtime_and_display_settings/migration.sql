-- AlterTable
ALTER TABLE "Entry" ADD COLUMN "showDuration" BOOLEAN;

-- AlterTable
ALTER TABLE "Media" ADD COLUMN "runtime" INTEGER;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "ratingScale" TEXT NOT NULL DEFAULT 'FIVE_STARS',
    "hiddenListTypes" TEXT NOT NULL DEFAULT '',
    "hiddenGridTypes" TEXT NOT NULL DEFAULT '',
    "achievementGlow" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_User" ("avatarUrl", "createdAt", "hiddenGridTypes", "hiddenListTypes", "id", "ratingScale", "username") SELECT "avatarUrl", "createdAt", "hiddenGridTypes", "hiddenListTypes", "id", "ratingScale", "username" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
