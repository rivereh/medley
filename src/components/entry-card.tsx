"use client";

import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { removeEntry, removeExtraPost, updateEntry } from "@/app/actions";
import type { Entry, Media } from "@/generated/prisma/client";
import { daysBetween, formatDuration, postDate, toDayInput, toLocalTimeInput } from "@/lib/dates";
import { hasProgress, showsDuration, STATUS_LABELS, TYPE_LABELS } from "@/lib/labels";
import { DayText, TimestampText } from "./date-text";
import { DetailsModal } from "./details-modal";
import { Poster } from "./poster";
import { RatingDisplay, RatingField, type RatingScale } from "./rating";

type EntryWithMedia = Entry & { media: Media };

/** Which completion of this title a completed post is, e.g. 2 of 3. */
export type CompletionNumber = { n: number; total: number };

/**
 * One post on the list. With `post`, it's one of the entry's earlier steps
 * kept as its own post: "planned" once it leaves planning, or "started" for a
 * game once it's completed, paused or dropped. Editing one edits the entry.
 * `time` is when this post's status was logged, shown when hovering its date.
 */
export function EntryCard({
  entry: e,
  completion,
  ratingScale,
  post = "entry",
  time,
  eager = false,
  glow = true,
}: {
  entry: EntryWithMedia;
  completion?: CompletionNumber;
  ratingScale: RatingScale;
  post?: "entry" | "planned" | "started";
  time?: Date | null;
  /** Starts on screen: load its poster right away. */
  eager?: boolean;
  /** The gold glow for 100% achievements (a setting). */
  glow?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [removing, startRemove] = useTransition();
  const isGame = e.media.type === "GAME";
  const isVideo = e.media.type === "VIDEO";
  const perfect = isGame && e.allAchievements && post === "entry";

  const remove = () => {
    if (post !== "entry") {
      const which = post === "planned" ? "planning" : "started";
      if (!confirm(`Remove the ${which} post for "${e.media.title}"? Its other posts stay.`)) return;
      startRemove(() => removeExtraPost(e.id, post));
      return;
    }
    if (!confirm(`Remove "${e.media.title}" from your list?`)) return;
    startRemove(() => removeEntry(e.id));
  };

  return (
    <article
      className={`relative flex gap-4 rounded-lg p-3 transition ${
        perfect && glow
          ? "bg-linear-to-br from-amber-400/50 via-yellow-600/20 to-surface shadow-[0_0_24px_-8px] shadow-amber-400/70 ring-1 ring-amber-300/70"
          : "bg-surface"
      } ${removing ? "opacity-50" : ""}`}
    >
      <button
        type="button"
        onClick={remove}
        disabled={removing}
        className="absolute right-2 top-2 rounded px-2 py-1 text-xs text-muted hover:bg-white/5 hover:text-red-400"
      >
        Remove
      </button>

      {/* Poster fills the card's height; min-h keeps short cards at a 2:3 poster.
          YouTube thumbnails get a wide frame instead, also filling the height.
          They use YouTube's medium thumbnail: true 16:9, without the black
          bars of the standard one. */}
      <button
        type="button"
        onClick={() => setShowDetails(true)}
        aria-label={`Show details for ${e.media.title}`}
        className={`shrink-0 rounded transition hover:brightness-110 hover:ring-2 hover:ring-accent ${
          isVideo ? "w-36 sm:w-44" : "w-20"
        }`}
      >
        <Poster
          src={isVideo ? `https://i.ytimg.com/vi/${e.media.externalId}/mqdefault.jpg` : e.media.posterUrl}
          alt={e.media.title}
          fill
          sizes={isVideo ? "176px" : "80px"}
          eager={eager}
        />
      </button>

      {/* Video cards can be shorter: their wide thumbnail sets no tall minimum. */}
      <div className={`flex min-w-0 flex-1 flex-col gap-2 ${isVideo ? "min-h-24" : "min-h-30"}`}>
        <div className="pr-16">
          <h2 className="text-lg font-semibold leading-tight">
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="text-left hover:text-accent hover:underline"
            >
              {e.media.title}
            </button>
          </h2>
          <p className="text-xs text-muted">
            {TYPE_LABELS[e.media.type]}
            {/* The channel for YouTube videos, the author for books */}
            {e.media.creator ? ` · ${e.media.creator}` : ""}
            {e.media.year ? ` · ${e.media.year}` : ""}
          </p>
        </div>

        {editing ? (
          <EditForm entry={e} ratingScale={ratingScale} onDone={() => setEditing(false)} />
        ) : (
          <>
            {post === "planned" ? (
              <p className={`text-sm font-medium ${STATUS_LINE.PLANNING.className}`}>
                {STATUS_LINE.PLANNING.text} <DayText day={e.plannedAt!} time={time} />
              </p>
            ) : post === "started" ? (
              <p className={`text-sm font-medium ${STATUS_LINE.IN_PROGRESS.className}`}>
                {STATUS_LINE.IN_PROGRESS.text} <DayText day={e.startedAt!} time={time} />
              </p>
            ) : (
              <Summary entry={e} completion={completion} ratingScale={ratingScale} time={time} />
            )}
            <div className="mt-auto flex items-center justify-end gap-3 pt-1 text-xs text-muted">
              <span>
                Added <TimestampText date={e.createdAt} />
              </span>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="rounded bg-background/60 px-3 py-1 font-medium text-foreground hover:bg-background"
              >
                Edit
              </button>
            </div>
          </>
        )}
      </div>

      {showDetails && (
        <DetailsModal
          result={{
            source: e.media.source,
            externalId: e.media.externalId,
            type: e.media.type,
            title: e.media.title,
            year: e.media.year,
            posterUrl: e.media.posterUrl,
            overview: e.media.overview,
          }}
          backdropUrl={e.media.backdropUrl}
          onClose={() => setShowDetails(false)}
        />
      )}
    </article>
  );
}

/** What each status's post says before its date, e.g. "Dropped on Oct 20, 2026". */
const STATUS_LINE = {
  PLANNING: { text: "Planned on", className: "text-violet-300" },
  IN_PROGRESS: { text: "Started on", className: "text-sky-400" },
  COMPLETED: { text: "Completed on", className: "text-accent" },
  PAUSED: { text: "Paused on", className: "text-amber-300" },
  DROPPED: { text: "Dropped on", className: "text-red-400" },
} as const;

const chipClass = "rounded-full bg-background/60 px-2 py-0.5 text-foreground/80";

function Summary({
  entry: e,
  completion,
  ratingScale,
  time,
}: {
  entry: EntryWithMedia;
  completion?: CompletionNumber;
  ratingScale: RatingScale;
  time?: Date | null;
}) {
  let progress: string | null = null;
  if (e.media.type === "GAME") {
    if (e.progress) progress = `${e.progress} hrs`;
  } else if (e.media.type === "BOOK") {
    // Progress is chapters; totalUnits is the page count, shown as its own chip.
    if (e.progress || e.media.chapters) {
      progress = `ch. ${e.progress}${e.media.chapters ? ` / ${e.media.chapters}` : ""}`;
    }
  } else if (hasProgress(e.media.type) && (e.progress || e.media.totalUnits)) {
    progress = `${e.progress}${e.media.totalUnits ? ` / ${e.media.totalUnits}` : ""} eps`;
  }

  const perfect = e.media.type === "GAME" && e.allAchievements;

  return (
    <div className="flex flex-col gap-1 text-sm">
      {e.rating && (
        <p className="flex items-center">
          <RatingDisplay value={e.rating} scale={ratingScale} />
        </p>
      )}
      <p className={`font-medium ${STATUS_LINE[e.status].className}`}>
        {STATUS_LINE[e.status].text} <DayText day={postDate(e)} time={time} />
        {e.status === "COMPLETED" && completion && completion.total > 1 && (
          <span
            title={`Completion ${completion.n} of ${completion.total}`}
            className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-xs"
          >
            #{completion.n}
          </span>
        )}
        {/* Shown per the post's setting, when it has both dates to measure between. */}
        {e.status === "COMPLETED" && showsDuration(e) && e.startedAt && e.finishedAt && (
          <span className="ml-2 text-xs font-normal text-muted">
            {formatDuration(daysBetween(e.startedAt, e.finishedAt))}
          </span>
        )}
      </p>
      {(progress || perfect || (e.media.type === "BOOK" && e.media.totalUnits)) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {progress && <span className={chipClass}>{progress}</span>}
          {e.media.type === "BOOK" && e.media.totalUnits && (
            <span className={chipClass}>{e.media.totalUnits} pages</span>
          )}
          {perfect && (
            <span className="rounded-full bg-amber-300/90 px-2 py-0.5 font-semibold text-black">
              🏆 100% achievements
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const inputClass =
  "rounded bg-background px-2 py-1 text-sm text-foreground [color-scheme:dark]";

function EditForm({
  entry: e,
  ratingScale,
  onDone,
}: {
  entry: EntryWithMedia;
  ratingScale: RatingScale;
  onDone: () => void;
}) {
  return (
    <form
      action={async (form) => {
        // The completion time is read here, in the browser, so it's the
        // user's clock; the server gets an exact moment (or "" to clear it).
        const day = String(form.get("finishedAt") ?? "");
        const time = String(form.get("completedTime") ?? "");
        form.set("completedAt", day && time ? new Date(`${day}T${time}`).toISOString() : "");
        form.delete("completedTime");
        await updateEntry(form);
        onDone();
      }}
      className="flex flex-col gap-3 text-sm"
    >
      <input type="hidden" name="id" value={e.id} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Status">
          <select name="status" defaultValue={e.status} className={inputClass}>
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        {hasProgress(e.media.type) && (
          <Field
            label={
              e.media.type === "GAME"
                ? "Hours"
                : e.media.type === "BOOK"
                  ? "Chapter"
                  : `Episodes${e.media.totalUnits ? ` / ${e.media.totalUnits}` : ""}`
            }
          >
            <input
              name="progress"
              type="number"
              min={0}
              max={(e.media.type === "BOOK" ? e.media.chapters : e.media.totalUnits) ?? undefined}
              defaultValue={e.progress}
              className={`${inputClass} w-20`}
            />
          </Field>
        )}
        {e.media.type === "BOOK" && (
          // Not available from Open Library, so the user enters it.
          <Field label="Total chapters">
            <input
              name="chapters"
              type="number"
              min={1}
              placeholder="?"
              defaultValue={e.media.chapters ?? ""}
              className={`${inputClass} w-20`}
            />
          </Field>
        )}
        <Field label="Rating">
          <RatingField
            name="rating"
            defaultValue={e.rating}
            scale={ratingScale}
            className={`${inputClass} w-16`}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Started">
          <input
            name="startedAt"
            type="date"
            defaultValue={toDayInput(e.startedAt)}
            className={inputClass}
          />
        </Field>
        <Field label="Completed">
          <input
            name="finishedAt"
            type="date"
            defaultValue={toDayInput(e.finishedAt)}
            className={inputClass}
          />
        </Field>
        <Field label="Time">
          <input
            name="completedTime"
            type="time"
            defaultValue={toLocalTimeInput(e.completedAt)}
            title="Optional. Leave empty to use the time it was logged."
            className={inputClass}
          />
        </Field>
        {e.media.type === "GAME" && (
          <label className="flex items-center gap-2 pb-1 text-sm">
            <input
              name="allAchievements"
              type="checkbox"
              defaultChecked={e.allAchievements}
              className="size-4 accent-amber-400"
            />
            🏆 100% achievements
          </label>
        )}
        <label
          className="flex items-center gap-2 pb-1 text-sm"
          title="Shows “took N days” on the completed post. Needs Started and Completed dates."
        >
          {/* Marks that the form has this setting (an unticked box sends nothing). */}
          <input type="hidden" name="durationSetting" value="1" />
          <input
            name="showDuration"
            type="checkbox"
            defaultChecked={showsDuration(e)}
            className="size-4 accent-[var(--accent)]"
          />
          Show how long it took
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded px-3 py-1 text-muted hover:text-foreground"
        >
          Cancel
        </button>
        <SaveButton />
      </div>
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="rounded bg-accent px-4 py-1 font-medium text-black disabled:opacity-60"
    >
      {pending ? "Saving…" : "Save"}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      {children}
    </label>
  );
}
