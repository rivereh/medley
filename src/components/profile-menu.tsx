import { ProfileSwitcher } from "./profile-switcher";
import { getCurrentUser, listProfiles } from "@/lib/user";

/** Loads the profiles for the header's profile menu (per request: reads a cookie). */
export async function ProfileMenu() {
  const [current, profiles] = await Promise.all([getCurrentUser(), listProfiles()]);
  return <ProfileSwitcher profiles={profiles} currentId={current.id} />;
}
