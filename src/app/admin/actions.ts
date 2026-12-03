"use server";

import { revalidatePath } from "next/cache";
import {
  checkAdminPassword,
  endSession,
  isAdminSetUp,
  MIN_PASSWORD_LENGTH,
  requireAdmin,
  setAdminPassword,
  signIn,
} from "@/lib/admin";
import { db } from "@/lib/db";
import { PROFILE_COLORS } from "@/lib/user";

type Result = { error?: string };

function revalidateAll() {
  revalidatePath("/", "layout");
}

const tooShort = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

/** First visit: creates the admin password. Only works while none is set. */
export async function setupAdmin(password: string): Promise<Result> {
  if (await isAdminSetUp()) return { error: "An admin password is already set." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: tooShort };
  await setAdminPassword(password);
  revalidatePath("/admin");
  return {};
}

export async function loginAdmin(password: string): Promise<Result> {
  if (!(await signIn(password))) return { error: "Wrong password." };
  revalidatePath("/admin");
  return {};
}

export async function logoutAdmin() {
  await endSession();
  revalidatePath("/admin");
}

export async function changeAdminPassword(current: string, next: string): Promise<Result> {
  await requireAdmin();
  if (!(await checkAdminPassword(current))) return { error: "Current password is wrong." };
  if (next.length < MIN_PASSWORD_LENGTH) return { error: tooShort };
  await setAdminPassword(next);
  return {};
}

/** Profile names: trimmed, 1–40 characters. */
function cleanName(name: string) {
  const n = name.trim().replace(/\s+/g, " ");
  return n.length >= 1 && n.length <= 40 ? n : null;
}

async function nameTaken(name: string, exceptId?: string) {
  const other = await db.user.findFirst({ where: { username: name, NOT: { id: exceptId } } });
  return Boolean(other);
}

export async function createProfile(name: string): Promise<Result> {
  await requireAdmin();
  const n = cleanName(name);
  if (!n) return { error: "Give the profile a name (up to 40 characters)." };
  if (await nameTaken(n)) return { error: `There's already a profile called “${n}”.` };
  const count = await db.user.count();
  await db.user.create({
    data: { username: n, color: PROFILE_COLORS[count % PROFILE_COLORS.length] },
  });
  revalidateAll();
  return {};
}

export async function renameProfile(id: string, name: string): Promise<Result> {
  await requireAdmin();
  const n = cleanName(name);
  if (!n) return { error: "Give the profile a name (up to 40 characters)." };
  if (await nameTaken(n, id)) return { error: `There's already a profile called “${n}”.` };
  await db.user.update({ where: { id }, data: { username: n } });
  revalidateAll();
  return {};
}

/**
 * Deletes a profile and everything on it (its list, posts and settings). The
 * name must be typed to confirm, and the last profile can't be deleted.
 */
export async function deleteProfile(id: string, confirmName: string): Promise<Result> {
  await requireAdmin();
  const profile = await db.user.findUnique({ where: { id } });
  if (!profile) return { error: "That profile no longer exists." };
  if (confirmName.trim() !== profile.username) {
    return { error: `Type “${profile.username}” to confirm.` };
  }
  if ((await db.user.count()) <= 1) return { error: "You can't delete the only profile." };
  // Entries, episode and reading logs and activity are deleted with it.
  await db.user.delete({ where: { id } });
  revalidateAll();
  return {};
}
