"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Profile = { id: string; username: string; color: string };

function Avatar({ profile, size = "size-8" }: { profile: Profile; size?: string }) {
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full text-sm font-bold text-black`}
      style={{ backgroundColor: profile.color }}
      aria-hidden
    >
      {profile.username.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** The profile menu in the header: who's using this browser, and switching. */
export function ProfileSwitcher({ profiles, currentId }: { profiles: Profile[]; currentId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const current = profiles.find((p) => p.id === currentId) ?? profiles[0];

  // Clicking anywhere else closes the menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (!current) return null;

  const choose = (id: string) => {
    setOpen(false);
    if (id === current.id) return;
    setPending(true);
    // A full page load as the new profile, so nothing from the previous one
    // lingers (e.g. cached search results from its list).
    const next = window.location.pathname + window.location.search;
    // Deliberately a full navigation (not router.push): the target is a
    // redirect route, and the new profile's page should load from scratch.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/api/switch-profile?${new URLSearchParams({ id, next })}`);
  };

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Profile: ${current.username}`}
        className={`flex items-center rounded-full ring-2 ring-transparent transition hover:ring-white/30 ${
          pending ? "opacity-60" : ""
        }`}
      >
        <Avatar profile={current} />
        <span className="sr-only">Profile: {current.username}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl bg-surface p-1.5 shadow-2xl shadow-black/60 ring-1 ring-white/10"
        >
          <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
            Profiles
          </p>
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={p.id === current.id}
              onClick={() => choose(p.id)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/5"
            >
              <Avatar profile={p} size="size-6" />
              <span className="min-w-0 flex-1 truncate">{p.username}</span>
              {p.id === current.id && <span className="text-accent">✓</span>}
            </button>
          ))}
          <div className="my-1 border-t border-white/5" />
          <Link
            href="/admin"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-white/5 hover:text-foreground"
          >
            Manage profiles…
          </Link>
        </div>
      )}
    </div>
  );
}
