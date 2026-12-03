"use client";

import { useState, useTransition } from "react";
import { updateDisabledTypes } from "@/app/actions";
import { TYPE_LABELS, type Type } from "@/lib/labels";

const TYPES = Object.keys(TYPE_LABELS) as Type[];

/** Where each type is searched, and whether that needs a key. */
const SOURCE: Record<Type, string> = {
  MOVIE: "TMDB (key needed)",
  TV: "TMDB (key needed)",
  ANIME: "AniList",
  GAME: "IGDB (keys needed)",
  BOOK: "Open Library",
  VIDEO: "YouTube links",
};

/**
 * Settings: turn whole media types on or off for this profile. Off means not
 * searched (so no API key is needed for it) and not shown anywhere, except,
 * optionally, things already completed.
 */
export function MediaTypesSetting({
  disabled: initialDisabled,
  keepCompleted: initialKeep,
}: {
  disabled: Type[];
  keepCompleted: boolean;
}) {
  const [disabled, setDisabled] = useState(initialDisabled);
  const [keep, setKeep] = useState(initialKeep);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [, startTransition] = useTransition();

  const save = (nextDisabled: Type[], nextKeep: boolean) => {
    setMessage(null);
    startTransition(async () => {
      const res = await updateDisabledTypes(nextDisabled, nextKeep);
      if (res.error) {
        setMessage({ ok: false, text: res.error });
        setDisabled(disabled); // undo
        return;
      }
      setMessage({ ok: true, text: "Saved ✓" });
    });
  };

  const toggle = (type: Type, on: boolean) => {
    const next = on ? disabled.filter((t) => t !== type) : [...disabled, type];
    setDisabled(next);
    save(next, keep);
  };

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid gap-2 sm:grid-cols-2">
        {TYPES.map((type) => {
          const on = !disabled.includes(type);
          return (
            <li key={type}>
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm transition ${
                  on ? "border-accent/50 bg-accent/5" : "border-white/10 opacity-70 hover:opacity-100"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => toggle(type, e.target.checked)}
                  className="size-4 accent-[var(--accent)]"
                />
                <span>
                  <span className="block font-medium">{TYPE_LABELS[type]}</span>
                  <span className="block text-xs text-muted">{SOURCE[type]}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={keep}
          onChange={(e) => {
            setKeep(e.target.checked);
            save(disabled, e.target.checked);
          }}
          className="size-4 accent-[var(--accent)]"
        />
        <span>
          Keep showing titles I’ve already completed
          <span className="block text-xs text-muted">
            Completed posts of turned-off types stay on My list.
          </span>
        </span>
      </label>

      {message && (
        <p className={`text-xs ${message.ok ? "text-accent" : "text-red-400"}`}>{message.text}</p>
      )}
    </div>
  );
}
