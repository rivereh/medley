-- Saved details predate Media.runtime: fetch them again the next time each
-- title's details are loaded (movies, shows, anime and videos have a length).
UPDATE "Media" SET "detailsFetchedAt" = NULL WHERE "type" IN ('MOVIE', 'TV', 'ANIME', 'VIDEO');
