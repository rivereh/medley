import { connection } from "next/server";
import { db } from "@/lib/db";
import { parseTypes } from "@/lib/labels";
import { CATEGORIES, type Category, categoryEnabled, type SearchResult } from "@/lib/sources";
import { searchCached } from "@/lib/sources/search-cache";
import { parseVideoId } from "@/lib/sources/youtube";
import { getCurrentUser } from "@/lib/user";

// Results per section in the header search's dropdown.
const LIMIT = 4;
const LIBRARY_LIMIT = 5;

/**
 * Header search, one section per request so each shows as soon as it's ready:
 *   ?q=…&source=library   titles on the user's list (database only, instant)
 *   ?q=…&source=<category> online results (cached; see search-cache.ts)
 */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  const source = url.searchParams.get("source") ?? "";
  if (query.length < 2) return Response.json({ results: [] });
  const user = await getCurrentUser();
  // Types turned off in Settings aren't searched or shown.
  const disabled = parseTypes(user.disabledTypes);

  if (source === "library") {
    const media = await db.media.findMany({
      where: {
        // On the list, and of a turned-on type (or kept: a completed one).
        entries: { some: { userId: user.id } },
        OR: [{ title: { contains: query } }, { creator: { contains: query } }],
        AND: disabled.length
          ? [
              {
                OR: [
                  { type: { notIn: disabled } },
                  ...(user.keepDisabledCompleted
                    ? [{ entries: { some: { userId: user.id, status: "COMPLETED" as const } } }]
                    : []),
                ],
              },
            ]
          : [],
      },
      orderBy: { updatedAt: "desc" },
      take: LIBRARY_LIMIT,
    });
    const results: SearchResult[] = media.map((m) => ({
      source: m.source,
      externalId: m.externalId,
      type: m.type,
      title: m.title,
      year: m.year,
      posterUrl: m.posterUrl,
      overview: m.creator ?? m.overview,
    }));
    return Response.json({ results });
  }

  if (!(source in CATEGORIES)) return Response.json({ error: "Unknown source" }, { status: 400 });
  const category = source as Category;
  // Turned off, or without a key: nothing to ask. YouTube only understands pasted links.
  if (!categoryEnabled(category, disabled)) return Response.json({ results: [] });
  if (!CATEGORIES[category].isConfigured()) return Response.json({ results: [] });
  if (category === "videos" && !parseVideoId(query)) return Response.json({ results: [] });

  try {
    const results = (await searchCached(category, query))
      .filter((r) => !disabled.includes(r.type))
      .slice(0, LIMIT);
    return Response.json({ results });
  } catch (err) {
    console.error(err);
    return Response.json({ results: [], error: "Search failed" });
  }
}
