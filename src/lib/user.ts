import { cookies } from "next/headers";
import { connection } from "next/server";
import { db } from "./db";

// Profiles: each User is one, with its own list, posts and settings. The
// browser remembers which one it's using in a cookie (picked from the header's
// profile menu). Profiles are for keeping things separate, not private: only
// the admin panel (/admin) is behind a password.

export const PROFILE_COOKIE = "medley-profile";
const FIRST_PROFILE = "Main";

/** Avatar colours, handed out in turn to new profiles. */
export const PROFILE_COLORS = ["#00c030", "#38bdf8", "#c084fc", "#fbbf24", "#f87171", "#2dd4bf"];

/** The profile this browser is using. */
export async function getCurrentUser() {
  // User data is per-request, so never prerender anything that reads it.
  await connection();
  const id = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (id) {
    const user = await db.user.findUnique({ where: { id } });
    if (user) return user;
  }
  // No choice yet (or its profile was deleted): the oldest profile, creating
  // the first one on a brand-new install.
  const first = await db.user.findFirst({ orderBy: { createdAt: "asc" } });
  return (
    first ??
    db.user.upsert({
      where: { username: FIRST_PROFILE },
      update: {},
      create: { username: FIRST_PROFILE },
    })
  );
}

/** All profiles, oldest first. */
export async function listProfiles() {
  // Per-request too: without this, a build would query the database while
  // prerendering any page with the header (and fail where there's no database,
  // like the Docker build).
  await connection();
  return db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, username: true, color: true },
  });
}
