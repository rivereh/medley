"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import type { MediaSource, MediaType, RatingScale } from "@/generated/prisma/enums";
import { parseDay, postDate, toDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import {
  isStatus,
  isType,
  progressTotal,
  showsDuration,
  type Status,
  TYPE_LABELS,
} from "@/lib/labels";
import { getDetailsCached } from "@/lib/sources/cache";
import { ensureEpisodeList, getEpisodeInfo, getEpisodeList } from "@/lib/sources/episodes";
import { getCurrentUser } from "@/lib/user";

type MediaRef = { source: MediaSource; type: MediaType; externalId: string };

function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" && v.length > 0 ? v : null;
}

/**
 * An entry's planning date after a status change. It's kept once set, so the
 * planning post stays on the list after the title moves on.
 */
function plannedAtFor(
  e: { status: Status; plannedAt: Date | null; statusAt: Date | null; createdAt: Date },
  status: Status,
) {
  const since = e.plannedAt ?? (e.status === "PLANNING" ? (e.statusAt ?? toDay(e.createdAt)) : null);
  return since ?? (status === "PLANNING" ? today() : null);
}

/** An ISO timestamp from a form, or null for empty or invalid. */
function completedAtFrom(value: string | null) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function revalidateAll() {
  revalidatePath("/list");
  revalidatePath("/search");
}

/** Full details for the modal, plus a summary of the user's posts for this title. */
export async function getMediaDetails(ref: MediaRef) {
  const [details, user] = await Promise.all([
    getDetailsCached(ref.source, ref.type, ref.externalId),
    getCurrentUser(),
  ]);
  const entries = await db.entry.findMany({
    where: {
      userId: user.id,
      media: { source: ref.source, externalId: ref.externalId, type: ref.type },
    },
    orderBy: { updatedAt: "desc" },
  });
  const latest = entries[0];
  // Oldest first, numbered the same way as the #2, #3… on My list.
  const completions = entries
    .filter((e) => e.status === "COMPLETED" && e.finishedAt)
    .sort(
      (a, b) =>
        a.finishedAt!.getTime() - b.finishedAt!.getTime() ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    )
    .map((e, i) => ({
      id: e.id,
      n: i + 1,
      finishedAt: e.finishedAt!,
      startedAt: e.startedAt,
      rating: e.rating,
      allAchievements: e.allAchievements,
      showDuration: showsDuration({ showDuration: e.showDuration, media: { type: ref.type } }),
    }));
  const tracked = latest
    ? {
        latestStatus: latest.status,
        // The status it's in now, unless that's just its latest completion.
        current: latest.status === "COMPLETED" ? null : { status: latest.status, date: postDate(latest) },
        completions,
        ratingScale: user.ratingScale,
      }
    : null;
  return { details, tracked };
}

/**
 * A show's episode list for the details modal, plus how far the user has got
 * (the progress of their most recently updated post for it) and when each
 * episode was last watched.
 */
export async function getMediaEpisodes(ref: MediaRef) {
  if (ref.type !== "ANIME" && ref.type !== "TV") return null;
  const [, user] = await Promise.all([
    getDetailsCached(ref.source, ref.type, ref.externalId), // makes sure the Media row exists
    getCurrentUser(),
  ]);
  const media = await db.media.findUniqueOrThrow({
    where: { source_externalId: { source: ref.source, externalId: ref.externalId } },
  });
  const [episodes, latest, logs] = await Promise.all([
    getEpisodeList(media),
    db.entry.findFirst({
      where: { userId: user.id, mediaId: media.id },
      orderBy: { updatedAt: "desc" },
      select: { progress: true },
    }),
    db.episodeLog.findMany({
      where: { userId: user.id, mediaId: media.id },
      select: { episode: true, watchedAt: true },
      orderBy: { watchedAt: "asc" },
    }),
  ]);
  // Episode number -> when it was last watched (including rewatches).
  const lastWatched: Record<number, Date> = {};
  for (const l of logs) lastWatched[l.episode] = l.watchedAt;
  return { episodes, progress: latest?.progress ?? 0, lastWatched };
}

/**
 * Adds a post for a title. Logging a completion finishes the title's open
 * post (planning / in progress / paused) if there is one; otherwise it
 * creates a new post, so earlier completions stay as they were.
 */
export async function addToList(
  ref: MediaRef & {
    status?: Status;
    finishedAt?: string | null;
    /** The exact moment it was completed (ISO), when the user set a time. */
    completedAt?: string | null;
    allAchievements?: boolean;
  },
) {
  const user = await getCurrentUser();
  // Look up metadata on the server rather than trusting what the client sends.
  // This also makes sure the title's Media row exists.
  const d = await getDetailsCached(ref.source, ref.type, ref.externalId);
  const media = await db.media.findUniqueOrThrow({
    where: { source_externalId: { source: d.source, externalId: d.externalId } },
  });

  // Save the show's episode list once the add has gone through, so +1 and the
  // details modal don't wait on it later.
  after(() => ensureEpisodeList(media).catch(() => {}));

  const status: Status = isStatus(ref.status) ? ref.status : "PLANNING";
  const completed = status === "COMPLETED";
  const finishedAt = completed ? (parseDay(ref.finishedAt) ?? today()) : null;
  const allAchievements = completed && media.type === "GAME" && Boolean(ref.allAchievements);
  const exact = completed && ref.completedAt ? new Date(ref.completedAt) : null;
  const completedAt = exact && !Number.isNaN(exact.getTime()) ? exact : null;

  const open = await db.entry.findFirst({
    where: {
      userId: user.id,
      mediaId: media.id,
      status: { in: ["PLANNING", "IN_PROGRESS", "PAUSED"] },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (open) {
    if (open.status === status) return;
    await db.entry.update({
      where: { id: open.id },
      data: {
        status,
        finishedAt,
        completedAt,
        allAchievements,
        progress: completed ? (progressTotal(media) ?? open.progress) : open.progress,
        startedAt: open.startedAt ?? (status === "IN_PROGRESS" ? today() : null),
        plannedAt: plannedAtFor(open, status),
        statusAt: today(),
      },
    });
    await db.activity.create({
      data: { userId: user.id, entryId: open.id, action: `status:${status}` },
    });
    revalidateAll();
    return;
  }

  const entry = await db.entry.create({
    data: {
      userId: user.id,
      mediaId: media.id,
      status,
      progress: completed ? (progressTotal(media) ?? 0) : 0,
      // A start date is only implied when they're starting it now.
      startedAt: status === "IN_PROGRESS" ? today() : null,
      finishedAt,
      completedAt,
      plannedAt: status === "PLANNING" ? today() : null,
      statusAt: today(),
      allAchievements,
    },
  });
  await db.activity.create({
    data: { userId: user.id, entryId: entry.id, action: completed ? "status:COMPLETED" : "added" },
  });

  revalidateAll();
}

export async function updateEntry(form: FormData) {
  const user = await getCurrentUser();
  const id = str(form, "id")!;
  const entry = await db.entry.findFirst({
    where: { id, userId: user.id },
    include: { media: { select: { id: true, totalUnits: true, chapters: true, type: true } } },
  });
  if (!entry) return;

  // Books: the edit form can set how many chapters the book has.
  if (entry.media.type === "BOOK" && form.has("chapters")) {
    const chapters = Number(str(form, "chapters"));
    entry.media.chapters = Number.isInteger(chapters) && chapters > 0 ? chapters : null;
    await db.media.update({
      where: { id: entry.media.id },
      data: { chapters: entry.media.chapters },
    });
  }

  const statusInput = str(form, "status");
  const status = isStatus(statusInput) ? statusInput : entry.status;
  const becameCompleted = status === "COMPLETED" && entry.status !== "COMPLETED";

  const rating = str(form, "rating");
  const progressInput = str(form, "progress");
  let progress = progressInput ? Math.max(0, Number(progressInput)) : 0;
  const total = progressTotal(entry.media);
  if (becameCompleted && total) progress = total;

  // Dates: use what the user typed. If the field was left empty, fill it in
  // automatically when the status implies it (started / completed).
  let startedAt = form.has("startedAt") ? parseDay(str(form, "startedAt")) : entry.startedAt;
  if (status === "IN_PROGRESS" && entry.status === "PLANNING" && !startedAt) startedAt = today();
  let finishedAt = form.has("finishedAt") ? parseDay(str(form, "finishedAt")) : entry.finishedAt;
  if (status === "COMPLETED" && !finishedAt) finishedAt = today();

  await db.entry.update({
    where: { id },
    data: {
      status,
      rating: rating ? Math.min(10, Math.max(1, Number(rating))) : null,
      progress,
      startedAt,
      finishedAt,
      plannedAt: plannedAtFor(entry, status),
      ...(status !== entry.status && { statusAt: today() }),
      allAchievements: entry.media.type === "GAME" && form.get("allAchievements") === "on",
      ...(form.has("durationSetting") && { showDuration: form.get("showDuration") === "on" }),
      // Exact completion time from the edit form ("" clears it).
      ...(form.has("completedAt") && { completedAt: completedAtFrom(str(form, "completedAt")) }),
    },
  });

  if (status !== entry.status) {
    await db.activity.create({
      data: { userId: user.id, entryId: id, action: `status:${status}` },
    });
  }

  revalidateAll();
}

export async function removeEntry(id: string) {
  const user = await getCurrentUser();
  await db.entry.deleteMany({ where: { id, userId: user.id } });
  revalidateAll();
}

/**
 * Removes an entry's separate planning or started post by clearing its date.
 * The entry's own post stays.
 */
export async function removeExtraPost(id: string, kind: "planned" | "started") {
  const user = await getCurrentUser();
  await db.entry.updateMany({
    where: { id, userId: user.id },
    data: kind === "planned" ? { plannedAt: null } : { startedAt: null },
  });
  revalidateAll();
}

/**
 * Media types turned off for this profile (not searched or shown), and
 * whether completed posts of those types still show on My list.
 */
export async function updateDisabledTypes(disabled: string[], keepCompleted: boolean) {
  const user = await getCurrentUser();
  const types = [...new Set(disabled.filter(isType))];
  if (types.length >= Object.keys(TYPE_LABELS).length) {
    return { error: "Keep at least one type turned on." };
  }
  await db.user.update({
    where: { id: user.id },
    data: { disabledTypes: types.join(","), keepDisabledCompleted: Boolean(keepCompleted) },
  });
  revalidatePath("/", "layout");
  return {};
}

/** Which media types My list hides, for the list or the grid view. */
export async function updateHiddenTypes(view: "list" | "grid", hidden: string[]) {
  if (view !== "list" && view !== "grid") return;
  const user = await getCurrentUser();
  const value = [...new Set(hidden.filter(isType))].join(",");
  await db.user.update({
    where: { id: user.id },
    data: view === "list" ? { hiddenListTypes: value } : { hiddenGridTypes: value },
  });
  revalidatePath("/list");
  revalidatePath("/settings");
}

/** Turns the gold glow on 100%-achievement games on or off. */
export async function updateAchievementGlow(on: boolean) {
  const user = await getCurrentUser();
  await db.user.update({ where: { id: user.id }, data: { achievementGlow: Boolean(on) } });
  revalidatePath("/list");
  revalidatePath("/settings");
}

export async function updateRatingScale(scale: RatingScale) {
  if (scale !== "TEN" && scale !== "FIVE_STARS") return;
  const user = await getCurrentUser();
  await db.user.update({ where: { id: user.id }, data: { ratingScale: scale } });
  revalidatePath("/list");
  revalidatePath("/settings");
}

/**
 * The +1 button: bumps an in-progress show's episode count and logs the
 * episode as its own post. Watching the final episode completes the show.
 */
export async function logNextEpisode(entryId: string) {
  const user = await getCurrentUser();
  const entry = await db.entry.findFirst({
    where: { id: entryId, userId: user.id },
    include: { media: true },
  });
  if (!entry || (entry.media.type !== "ANIME" && entry.media.type !== "TV")) return null;

  const episode = entry.progress + 1;
  const total = entry.media.totalUnits;
  if (total && episode > total) return null;

  const info = await getEpisodeInfo(entry.media, episode);
  const finished = total !== null && episode === total;

  await db.$transaction([
    db.episodeLog.create({
      data: {
        userId: user.id,
        entryId: entry.id,
        mediaId: entry.mediaId,
        episode,
        season: info.season,
        seasonEpisode: info.seasonEpisode,
        title: info.title,
      },
    }),
    db.entry.update({
      where: { id: entry.id },
      data: {
        progress: episode,
        startedAt: entry.startedAt ?? today(),
        ...(finished && { status: "COMPLETED", finishedAt: today(), statusAt: today() }),
      },
    }),
    db.activity.create({
      data: {
        userId: user.id,
        entryId: entry.id,
        action: finished ? "status:COMPLETED" : `episode:${episode}`,
      },
    }),
  ]);

  revalidateAll();
  return { episode, title: info.title, finished };
}

/**
 * One episode for the episode modal: its details from the saved episode list
 * (fetched first if needed) and every time the user watched it, newest first.
 */
export async function getEpisodeDetails(mediaId: string, episode: number) {
  const user = await getCurrentUser();
  const media = await db.media.findUnique({ where: { id: mediaId } });
  if (!media || (media.type !== "ANIME" && media.type !== "TV")) return null;

  await ensureEpisodeList(media);
  const [info, watches] = await Promise.all([
    db.mediaEpisode.findUnique({ where: { mediaId_number: { mediaId, number: episode } } }),
    db.episodeLog.findMany({
      where: { userId: user.id, mediaId, episode },
      select: { id: true, watchedAt: true },
      orderBy: { watchedAt: "desc" },
    }),
  ]);
  return { info, watches };
}

/**
 * The Log button on an episode in the details modal: a post for that one
 * episode, and nothing else. It's not tied to a list post, so it never adds
 * the show, changes its status or moves its progress.
 */
export async function logEpisode(ref: MediaRef, episode: number) {
  if (ref.type !== "ANIME" && ref.type !== "TV") return null;
  if (!Number.isInteger(episode) || episode < 1) return null;
  const user = await getCurrentUser();
  const d = await getDetailsCached(ref.source, ref.type, ref.externalId);
  const media = await db.media.findUniqueOrThrow({
    where: { source_externalId: { source: d.source, externalId: d.externalId } },
  });
  if (media.totalUnits && episode > media.totalUnits) return null;

  const info = await getEpisodeInfo(media, episode);
  await db.episodeLog.create({
    data: {
      userId: user.id,
      mediaId: media.id,
      episode,
      season: info.season,
      seasonEpisode: info.seasonEpisode,
      title: info.title,
    },
  });

  revalidateAll();
  return { episode, title: info.title };
}

/**
 * Logs chapters of a book read in one go, e.g. 11-12. `from` comes from the
 * user, so a book started mid-way isn't counted as 1-12. Optionally sets the
 * book's chapter count. Reaching the last chapter completes the book, like
 * watching a show's final episode.
 */
export async function logChapters(
  entryId: string,
  from: number,
  to: number,
  totalChapters?: number | null,
) {
  const user = await getCurrentUser();
  const entry = await db.entry.findFirst({
    where: { id: entryId, userId: user.id },
    include: { media: true },
  });
  if (!entry || entry.media.type !== "BOOK") return null;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) return null;

  const total =
    totalChapters && Number.isInteger(totalChapters) && totalChapters > 0
      ? totalChapters
      : entry.media.chapters;
  if (total && to > total) return null;
  const finished = total !== null && to === total && entry.status !== "COMPLETED";

  await db.$transaction([
    ...(total !== entry.media.chapters
      ? [db.media.update({ where: { id: entry.mediaId }, data: { chapters: total } })]
      : []),
    db.chapterLog.create({
      data: {
        userId: user.id,
        entryId: entry.id,
        mediaId: entry.mediaId,
        fromChapter: from,
        toChapter: to,
      },
    }),
    db.entry.update({
      where: { id: entry.id },
      data: {
        progress: to,
        startedAt: entry.startedAt ?? today(),
        ...(finished && { status: "COMPLETED", finishedAt: today(), statusAt: today() }),
      },
    }),
    db.activity.create({
      data: {
        userId: user.id,
        entryId: entry.id,
        action: finished ? "status:COMPLETED" : `chapters:${from}-${to}`,
      },
    }),
  ]);

  revalidateAll();
  return { from, to, finished };
}

/**
 * Removes a chapter post (one day's logs for a book). If it included the
 * chapter the book is currently on, progress goes back to before it.
 */
export async function removeChapterLogs(ids: string[]) {
  const user = await getCurrentUser();
  const logs = await db.chapterLog.findMany({
    where: { id: { in: ids }, userId: user.id },
    include: { entry: true },
  });
  if (!logs.length) return;

  await db.chapterLog.deleteMany({ where: { id: { in: logs.map((l) => l.id) } } });
  const entry = logs[0].entry;
  const lastRemoved = Math.max(...logs.map((l) => l.toChapter));
  if (entry.progress === lastRemoved) {
    await db.entry.update({
      where: { id: entry.id },
      data: { progress: Math.min(...logs.map((l) => l.fromChapter)) - 1 },
    });
  }
  revalidateAll();
}

/**
 * Removes an episode post. Undoing the latest +1 also rolls progress back
 * (episodes logged on their own never counted toward progress).
 */
export async function removeEpisodeLog(id: string) {
  const user = await getCurrentUser();
  const log = await db.episodeLog.findFirst({
    where: { id, userId: user.id },
    include: { entry: true },
  });
  if (!log) return;

  await db.episodeLog.delete({ where: { id } });
  if (log.entry && log.entry.progress === log.episode) {
    await db.entry.update({
      where: { id: log.entry.id },
      data: { progress: log.episode - 1 },
    });
  }
  revalidateAll();
}

/** Changes when an episode post says it was watched. */
export async function updateEpisodeWatchedAt(id: string, watchedAt: string) {
  const date = new Date(watchedAt);
  if (Number.isNaN(date.getTime())) return;
  const user = await getCurrentUser();
  await db.episodeLog.updateMany({ where: { id, userId: user.id }, data: { watchedAt: date } });
  revalidatePath("/list");
}
