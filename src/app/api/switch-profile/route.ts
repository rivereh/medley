import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { PROFILE_COOKIE } from "@/lib/user";

/**
 * Switches this browser to another profile, then goes back to the page it
 * came from. A plain navigation (not a server action): the whole page loads
 * fresh as the new profile, with nothing from the old one left streaming in.
 *   /api/switch-profile?id=<profile id>&next=/list
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  // Only same-site paths, so this can't be used to redirect elsewhere.
  const next = url.searchParams.get("next") ?? "/list";
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/list";

  const profile = await db.user.findUnique({ where: { id }, select: { id: true } });
  if (profile) {
    (await cookies()).set(PROFILE_COOKIE, profile.id, {
      path: "/",
      sameSite: "lax",
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return new Response(null, {
    status: 303,
    headers: { Location: target, "Cache-Control": "no-store" },
  });
}
