"use client";

import { useState } from "react";
import { STATUS_LABELS, TYPE_LABELS, type Status } from "@/lib/labels";
import type { SearchResult } from "@/lib/sources/types";
import { DetailsModal } from "./details-modal";
import { Poster } from "./poster";
import { QuickAddButton } from "./quick-add-button";

export function ResultCard({
  result,
  status,
  eager = false,
}: {
  result: SearchResult;
  status: Status | null;
  eager?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full flex-col gap-2 text-left"
      >
        <div className="relative w-full transition group-hover:brightness-110 group-hover:ring-2 group-hover:ring-accent rounded">
          <Poster src={result.posterUrl} alt={result.title} eager={eager} />
          {status && (
            <span className="absolute left-1 top-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-accent">
              {STATUS_LABELS[status]}
            </span>
          )}
        </div>
        <div>
          <p className="text-sm font-medium leading-tight">{result.title}</p>
          <p className="text-xs text-muted">
            {TYPE_LABELS[result.type]}
            {result.year ? ` · ${result.year}` : ""}
          </p>
        </div>
      </button>
      {/* Beside the card's button, not inside it (buttons can't nest). Sits on
          the poster's bottom-right corner. */}
      <div className="pointer-events-none absolute right-1.5 top-0 flex aspect-[2/3] w-[calc(100%-0.75rem)] items-end justify-end pb-1.5">
        <QuickAddButton result={result} className="pointer-events-auto" />
      </div>
      {open && <DetailsModal result={result} onClose={() => setOpen(false)} />}
    </div>
  );
}
