# Medley | All in One Media Tracker

<img src="https://i.imgur.com/Eja82RH.png" width="700px" />

An all-in-one tracker for **movies, TV shows, anime, games, books and YouTube videos**, inspired by Letterboxd and AniList. It runs on your own server or computer, and everything stays in a single database file.

- **Search** movies and TV (TMDB), anime (AniList), games (IGDB) and books (Open Library) from one search box, or paste a YouTube link to add a video. Results show as you type; click any of them for details.
- **Log completions** with a date and a rating, either out of 10 or as 5 stars with half stars. Rewatches and replays become their own posts, numbered #1, #2…
- **Track shows and anime episode by episode.** In-progress shows sit at the top of your list: press **+** to log the next episode, saved with its episode name. Each show's details list every episode with thumbnails.
- **Track books chapter by chapter.** Press **+** to log the chapters you read (e.g. 11–14). Each day's reading becomes one post, like "Read chapters 1–10".
- **Mark 100% achievements** on games to give their post a gold glow.
- **List or grid view**, with search, filters and sorting by status, type, date, rating and more.
- **Profiles**, each with its own list and settings, managed from a password-protected admin panel.
- **Export and import** your list as one file, from Settings.

## Running on CasaOS

Medley is published as a Docker image, `ghcr.io/rivereh/medley`, for Intel/AMD and ARM (Raspberry Pi, ZimaBoard).

1. In CasaOS, open the **App Store**, click **Custom Install**, then **Import**.
2. Paste in [`docker/casaos.yml`](docker/casaos.yml) and click **Submit**.
3. Fill in your [API keys](#api-keys) under **Environment Variables**. Check that `TZ` is your time zone (e.g. `America/Los_Angeles`); CasaOS usually fills it in. Then click **Install**.

Medley opens on port 3000. Your data lives in `/DATA/AppData/medley/data` on the server.

**Settings → Time zone** shows the zone Medley is using and warns if it doesn't match your browser. Without the right one, things you log in the evening get the next day's date.

## Running with Docker

The same file works with Docker Compose. Edit the API keys and `TZ` in [`docker/casaos.yml`](docker/casaos.yml) (and the data folder under `volumes` if you like), then:

```bash
docker compose -f docker/casaos.yml up -d
```

Or with `docker run`:

```bash
docker run -d --name medley -p 3000:3000 \
  -v medley-data:/data \
  -e TZ=America/Los_Angeles \
  -e TMDB_READ_TOKEN=... \
  -e TWITCH_CLIENT_ID=... \
  -e TWITCH_CLIENT_SECRET=... \
  ghcr.io/rivereh/medley:latest
```

The database is created and updated automatically when the container starts.

## Running from source

Requires [Node.js](https://nodejs.org) 24 or newer.

```bash
npm install
```

Create a `.env` file in the project folder with your [API keys](#api-keys):

```env
DATABASE_URL="file:./prisma/dev.db"
TMDB_READ_TOKEN=""
TWITCH_CLIENT_ID=""
TWITCH_CLIENT_SECRET=""
```

Set up the database and start Medley at <http://localhost:3000>:

```bash
npx prisma migrate dev
npm run dev
```

To build the Docker image yourself: `docker build -t medley .`

## API keys

Anime, books and YouTube work straight away. **Movies, TV and games need free API keys**: put them in `.env` when running from source, or in the environment variables for CasaOS and Docker.

### Movies & TV: TMDB

1. Create a free account at [themoviedb.org](https://www.themoviedb.org/signup).
2. Go to **Settings → API** ([direct link](https://www.themoviedb.org/settings/api)) and request an API key.
3. On the same page, copy the long **API Read Access Token** into `TMDB_READ_TOKEN`.

### Games: IGDB (via Twitch)

1. Log in at [dev.twitch.tv/console](https://dev.twitch.tv/console) with a Twitch account.
2. Click **Register Your Application** and fill out the form.
3. Click **Create**, then **Manage** on your new app.
4. Copy the **Client ID** into `TWITCH_CLIENT_ID`.
5. Click **New Secret**, then copy it into `TWITCH_CLIENT_SECRET`.

### Anime, books and YouTube

No keys needed: anime comes from AniList, books from Open Library, and YouTube videos are added by pasting a link into the search box. (Searching YouTube by name would need a Google API key, so it isn't supported.)

## Profiles and the admin panel

Medley can hold several **profiles**, each with its own list, posts and settings (handy for separate people, or separate kinds of tracking). Switch profiles from the round button at the top right; each browser remembers its own choice.

Manage profiles in the **admin panel** at `/admin` (or **Settings → Admin panel**). The first visit asks you to set an admin password. There you can add, rename and delete profiles, download a backup of any profile, and change the password. Deleting a profile removes everything on it, so download a backup first.

Forgot the admin password? Start Medley with `MEDLEY_RESET_ADMIN=1` (in `.env`, or as an environment variable in CasaOS/Docker), set a new password at `/admin`, then remove that setting and restart.

## Updating

Medley checks GitHub for new releases and shows **Update available** at the top of the page when there is one. **Settings → Updates** shows your version and how to update. Set `MEDLEY_UPDATE_CHECK=false` to turn the check off.

Back up first with **Settings → Your data → Download export**.

- **CasaOS:** open Medley's settings in CasaOS, change the image tag to the new version and save.
- **Docker:** `docker compose -f docker/casaos.yml pull && docker compose -f docker/casaos.yml up -d` (or pull and recreate your `docker run` container).
- **From source:** `git pull`, `npm install`, `npx prisma migrate dev`, then restart.

Your data is kept, and the database updates itself.
