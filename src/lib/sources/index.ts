import "server-only";
import type { MediaSource, MediaType } from "@/generated/prisma/enums";
import { getAnilistDetails, searchAnilist } from "./anilist";
import { getIgdbDetails, hasIgdbCredentials, searchIgdb } from "./igdb";
import { getOpenLibraryDetails, searchOpenLibrary } from "./openlibrary";
import { getTmdbDetails, hasTmdbToken, searchTmdb } from "./tmdb";
import { getYoutubeDetails, searchYoutube } from "./youtube";
import type { Type } from "@/lib/labels";
import type { MediaDetails, SearchResult } from "./types";

export type { MediaDetails, SearchResult };

// One searchable category per source.
export const CATEGORIES = {
  screen: {
    types: ["MOVIE", "TV"],
    label: "Movies & TV",
    search: searchTmdb,
    isConfigured: hasTmdbToken,
    setupHint: "Add a free TMDB key (TMDB_READ_TOKEN) to config.env, see README.txt,",
  },
  anime: {
    types: ["ANIME"],
    label: "Anime",
    search: searchAnilist,
    isConfigured: () => true,
    setupHint: "",
  },
  games: {
    types: ["GAME"],
    label: "Games",
    search: searchIgdb,
    isConfigured: hasIgdbCredentials,
    setupHint:
      "Add free Twitch keys (TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET) to config.env, see README.txt,",
  },
  books: {
    types: ["BOOK"],
    label: "Books",
    search: searchOpenLibrary,
    isConfigured: () => true,
    setupHint: "",
  },
  videos: {
    types: ["VIDEO"],
    label: "YouTube",
    search: searchYoutube,
    isConfigured: () => true,
    setupHint: "",
    // Searching YouTube needs an API key, so only pasted links work.
    emptyHint: "Paste a YouTube video link to add it.",
  },
} satisfies Record<
  string,
  {
    label: string;
    search: (q: string) => Promise<SearchResult[]>;
    isConfigured: () => boolean;
    setupHint: string;
    /** Shown instead of "No results." */
    emptyHint?: string;
    /** The media types this source returns (to skip it when they're turned off). */
    types: Type[];
  }
>;

export type Category = keyof typeof CATEGORIES;

/** Whether a source is worth searching: false if all its types are turned off. */
export function categoryEnabled(category: Category, disabled: Type[]) {
  return CATEGORIES[category].types.some((t) => !disabled.includes(t));
}

export function getDetails(
  source: MediaSource,
  type: MediaType,
  externalId: string,
): Promise<MediaDetails> {
  switch (source) {
    case "TMDB":
      if (type !== "MOVIE" && type !== "TV") throw new Error(`Bad TMDB type ${type}`);
      return getTmdbDetails(type, externalId);
    case "ANILIST":
      return getAnilistDetails(externalId);
    case "IGDB":
      return getIgdbDetails(externalId);
    case "OPENLIBRARY":
      return getOpenLibraryDetails(externalId);
    case "YOUTUBE":
      return getYoutubeDetails(externalId);
  }
}
