"use client";

import { useState, useTransition } from "react";
import { addToList } from "@/app/actions";
import { toLocalDayInput } from "@/lib/dates";
import type { SearchResult } from "@/lib/sources/types";

/**
 * One click: log a search result as completed today, without opening its
 * details. (Today by this browser's clock, so the date is the user's.)
 */
export function QuickAddButton({
  result,
  className = "",
}: {
  result: SearchResult;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      try {
        await addToList({
          source: result.source,
          type: result.type,
          externalId: result.externalId,
          status: "COMPLETED",
          finishedAt: toLocalDayInput(new Date()),
        });
        setState("done");
      } catch {
        setState("failed");
      }
    });

  const label =
    state === "done"
      ? `${result.title} logged as completed`
      : state === "failed"
        ? "Couldn't add it. Try again"
        : `Mark ${result.title} as completed today`;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (state !== "done") add();
      }}
      disabled={pending || state === "done"}
      title={label}
      aria-label={label}
      className={`flex h-7 shrink-0 items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold shadow-md transition ${
        state === "done"
          ? "bg-accent text-black"
          : state === "failed"
            ? "bg-red-500 text-white"
            : "bg-black/70 text-white ring-1 ring-white/20 backdrop-blur-md hover:bg-accent hover:text-black"
      } ${pending ? "opacity-60" : ""} ${className}`}
    >
      {pending ? "…" : state === "done" ? "Added" : state === "failed" ? "Retry" : "Quick Add"}
    </button>
  );
}
