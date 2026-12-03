import { isAdmin } from "@/lib/admin";
import { buildBackup } from "@/lib/backup";
import { toLocalDayInput } from "@/lib/dates";
import { db } from "@/lib/db";

/** Admin panel: downloads one profile's data as an export file. */
export async function GET(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("profile") ?? "";
  const profile = await db.user.findUnique({ where: { id } });
  if (!profile) return Response.json({ error: "No such profile." }, { status: 404 });

  const backup = await buildBackup(profile.id);
  const safeName = profile.username.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "profile";
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="medley-${safeName}-${toLocalDayInput(new Date())}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
