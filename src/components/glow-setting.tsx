"use client";

import { useState, useTransition } from "react";
import { updateAchievementGlow } from "@/app/actions";

/** Settings: the gold glow on 100%-achievement games. */
export function GlowSetting({ current }: { current: boolean }) {
  const [on, setOn] = useState(current);
  const [saved, setSaved] = useState(false);
  const [, startTransition] = useTransition();

  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          const next = e.target.checked;
          setOn(next);
          setSaved(false);
          startTransition(async () => {
            await updateAchievementGlow(next);
            setSaved(true);
          });
        }}
        className="size-4 accent-amber-400"
      />
      <span>
        Gold glow on games with 🏆 100% achievements
        <span className="block text-xs text-muted">
          The 🏆 badge still shows when this is off.
        </span>
      </span>
      {saved && <span className="ml-auto text-xs text-accent">Saved ✓</span>}
    </label>
  );
}
