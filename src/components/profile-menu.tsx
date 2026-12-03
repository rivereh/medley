import { connection } from "next/server";
import { ProfileSwitcher } from "./profile-switcher";
import { getCurrentUser, listProfiles } from "@/lib/user";

/** Loads the profiles for the header's profile menu (per request: reads a cookie). */
export async function ProfileMenu() {
  // Before any query: never prerender this (see listProfiles).
  await connection();
  const [current, profiles] = await Promise.all([getCurrentUser(), listProfiles()]);
  return <ProfileSwitcher profiles={profiles} currentId={current.id} />;
}
