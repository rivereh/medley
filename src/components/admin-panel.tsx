"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  changeAdminPassword,
  createProfile,
  deleteProfile,
  loginAdmin,
  logoutAdmin,
  renameProfile,
  setupAdmin,
} from "@/app/admin/actions";
import { formatTimestamp } from "@/lib/dates";

const inputClass =
  "rounded-lg bg-background px-3 py-2 text-sm text-foreground outline-none ring-1 ring-white/10 focus:ring-2 focus:ring-accent";
const buttonClass =
  "rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black disabled:opacity-60";
const quietButton = "rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-white/5 hover:text-foreground";
const card = "flex flex-col gap-3 rounded-lg bg-surface p-4";

/** First-time setup (create the password) or sign in. */
export function AdminLogin({ mode }: { mode: "setup" | "login" }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const setup = mode === "setup";

  const submit = () =>
    startTransition(async () => {
      setError(null);
      if (setup && password !== confirm) {
        setError("The passwords don’t match.");
        return;
      }
      const res = setup ? await setupAdmin(password) : await loginAdmin(password);
      if (res.error) setError(res.error);
      else router.refresh();
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`${card} max-w-sm`}
    >
      <div>
        <h2 className="font-semibold">{setup ? "Set an admin password" : "Sign in"}</h2>
        <p className="text-sm text-muted">
          {setup
            ? "The admin panel manages profiles and their data. Choose a password to protect it."
            : "Enter the admin password to manage profiles."}
        </p>
      </div>
      <input
        type="password"
        autoComplete={setup ? "new-password" : "current-password"}
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoFocus
        className={inputClass}
      />
      {setup && (
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Repeat password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
        />
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button disabled={pending || !password} className={`${buttonClass} self-start`}>
        {pending ? "…" : setup ? "Set password" : "Sign in"}
      </button>
    </form>
  );
}

type Profile = {
  id: string;
  name: string;
  color: string;
  createdAt: Date;
  posts: number;
  logs: number;
};

/** The signed-in admin panel: profiles, backups and the password. */
export function AdminPanel({ profiles, currentId }: { profiles: Profile[]; currentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <>
      <section className={card}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Profiles</h2>
            <p className="text-sm text-muted">
              Each profile has its own list and settings. Switch between them from the menu at the
              top right.
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await logoutAdmin();
                router.refresh();
              })
            }
            className={quietButton}
          >
            Sign out
          </button>
        </div>

        <ul className="flex flex-col divide-y divide-white/5">
          {profiles.map((p) => (
            <ProfileRow key={p.id} profile={p} current={p.id === currentId} only={profiles.length === 1} />
          ))}
        </ul>

        <NewProfile />
      </section>

      <ChangePassword />
    </>
  );
}

function ProfileRow({ profile: p, current, only }: { profile: Profile; current: boolean; only: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "rename" | "delete">("view");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await action();
      if (res.error) setError(res.error);
      else {
        setMode("view");
        router.refresh();
      }
    });

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-black"
          style={{ backgroundColor: p.color }}
          aria-hidden
        >
          {p.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {p.name}
            {current && <span className="ml-2 text-xs text-accent">this browser</span>}
          </p>
          <p className="text-xs text-muted">
            {p.posts} post{p.posts === 1 ? "" : "s"} · {p.logs} episode/reading log
            {p.logs === 1 ? "" : "s"} · created {formatTimestamp(p.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <a href={`/api/admin/backup?profile=${encodeURIComponent(p.id)}`} className={quietButton}>
            Backup
          </a>
          <button
            type="button"
            onClick={() => {
              setMode("rename");
              setValue(p.name);
              setError(null);
            }}
            className={quietButton}
          >
            Rename
          </button>
          {!only && (
            <button
              type="button"
              onClick={() => {
                setMode("delete");
                setValue("");
                setError(null);
              }}
              className={`${quietButton} hover:text-red-400`}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {mode === "rename" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => renameProfile(p.id, value));
          }}
          className="flex flex-wrap items-center gap-2 pl-12"
        >
          <input value={value} onChange={(e) => setValue(e.target.value)} autoFocus className={inputClass} />
          <button disabled={pending} className={buttonClass}>
            Save
          </button>
          <button type="button" onClick={() => setMode("view")} className={quietButton}>
            Cancel
          </button>
        </form>
      )}

      {mode === "delete" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => deleteProfile(p.id, value));
          }}
          className="flex flex-col gap-2 rounded-lg bg-red-500/10 p-3 pl-12 ring-1 ring-red-400/30"
        >
          <p className="text-sm">
            This permanently deletes <strong>{p.name}</strong> and everything on it: its list,
            posts, episode and reading logs, and settings. Download a backup first if you might
            want it back. Type <strong>{p.name}</strong> to confirm.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
              placeholder={p.name}
              className={inputClass}
            />
            <button
              disabled={pending || value.trim() !== p.name}
              className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Delete profile
            </button>
            <button type="button" onClick={() => setMode("view")} className={quietButton}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && <p className="pl-12 text-sm text-red-400">{error}</p>}
    </li>
  );
}

function NewProfile() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          setError(null);
          const res = await createProfile(name);
          if (res.error) setError(res.error);
          else {
            setName("");
            router.refresh();
          }
        });
      }}
      className="flex flex-col gap-2 border-t border-white/5 pt-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New profile name"
          maxLength={40}
          className={inputClass}
        />
        <button disabled={pending || !name.trim()} className={buttonClass}>
          Add profile
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await changeAdminPassword(current, next);
          setMessage(
            res.error
              ? { ok: false, text: res.error }
              : { ok: true, text: "Password changed. Other browsers were signed out." },
          );
          if (!res.error) {
            setCurrent("");
            setNext("");
          }
        });
      }}
      className={card}
    >
      <h2 className="font-semibold">Admin password</h2>
      <div className="flex flex-wrap gap-2">
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Current password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className={inputClass}
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder="New password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className={inputClass}
        />
        <button disabled={pending || !current || !next} className={buttonClass}>
          Change
        </button>
      </div>
      {message && (
        <p className={`text-sm ${message.ok ? "text-accent" : "text-red-400"}`}>{message.text}</p>
      )}
    </form>
  );
}
