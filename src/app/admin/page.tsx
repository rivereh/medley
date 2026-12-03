import { connection } from "next/server";
import { Suspense } from "react";
import { AdminLogin, AdminPanel } from "@/components/admin-panel";
import { isAdmin, isAdminSetUp } from "@/lib/admin";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/user";

export default function AdminPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Admin />
      </Suspense>
    </div>
  );
}

async function Admin() {
  await connection();
  if (!(await isAdminSetUp())) return <AdminLogin mode="setup" />;
  if (!(await isAdmin())) return <AdminLogin mode="login" />;

  const [current, profiles] = await Promise.all([
    getCurrentUser(),
    db.user.findMany({
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { entries: true, episodes: true, chapters: true } } },
    }),
  ]);
  return (
    <AdminPanel
      currentId={current.id}
      profiles={profiles.map((p) => ({
        id: p.id,
        name: p.username,
        color: p.color,
        createdAt: p.createdAt,
        posts: p._count.entries,
        logs: p._count.episodes + p._count.chapters,
      }))}
    />
  );
}
