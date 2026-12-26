# CINEVERSE

**Discover. Explore. Experience.**

CINEVERSE is a JavaScript application for film and TV discovery. React and Vite serve the interface. A Node function handles TMDB requests, and Supabase Auth and PostgreSQL store private libraries. Tailwind, Framer Motion, Lucide and Three.js provide layout, interaction and animation.

## Run on Windows, macOS or Linux

1. Extract the ZIP. Open the folder containing package.json in VS Code.
2. Install [Node.js](https://nodejs.org/) 22.12+ or 24 LTS with npm.
3. Open a terminal in this folder and run the following commands.

```sh
npm ci
npm run dev
```

Open the local address Vite prints, usually http://localhost:5173. The Vite dev and preview plugins both mount the same server handler used on Vercel. Opening index.html directly or serving dist alone omits the API.

**Try it without credentials.** A small editorial selection of real titles supports search, genre and year filtering, previews, comparison, recommendations and the movie map. Try /movie-map?id=693134 or /watch-order?id=11. Images and YouTube require internet access. Editorial entries use original summaries, selected cast, approximate episode lengths and year-only dates. Live rankings, ratings, provider feeds and full credits need TMDB. Account features need Supabase. The two connections are independent.

## Configure the services

Copy .env.example to .env.local. In Windows PowerShell run `Copy-Item .env.example .env.local`. In Bash run `cp .env.example .env.local`. Fill in these three values, then restart Vite.

| Variable | Where to get it | Visibility |
| --- | --- | --- |
| TMDB_READ_TOKEN | [TMDB API settings](https://www.themoviedb.org/settings/api), API Read Access Token | Server only |
| VITE_SUPABASE_URL | [Supabase dashboard](https://supabase.com/dashboard), project Connect dialog | Public |
| VITE_SUPABASE_PUBLISHABLE_KEY | Supabase project API keys, publishable key | Public |

### TMDB

Register your application, review the terms and copy the long read access token without a Bearer prefix. Keep it out of all VITE_ variables. The function sets the bearer header and permits only known endpoints, query values and GET requests. Check /api/catalog?path=status for the configuration flag. This flag confirms presence only. Load /api/catalog?path=trending/movie/day to verify access. A 401 means the token needs attention. A 429 means to wait before retrying.

The shared catalog service handles trending feeds, search, discovery, streaming platforms, keywords and collections. Title calls append credits, videos, similar titles, recommendations, watch/providers and keywords. Public responses can be cached for two minutes by browsers and 15 minutes at the edge. Private library data bypasses this proxy. Client queries and bounded title-detail caching reduce repeat requests. Rendered cards use TMDB image URLs. The app never hosts films.

### Supabase

1. Create a fresh project. Open SQL Editor, paste all of [supabase/schema.sql](supabase/schema.sql), and run once. It executes in one transaction. For an existing database inspect naming conflicts first.
2. In Authentication enable the email/password provider. Configure confirmation email and a production SMTP sender. Set the Site URL to your application origin.
3. Add exact allowed redirect URLs for http://localhost:5173/profile and http://localhost:5173/reset. Add the equivalent production URLs after Vercel assigns your domain. Include any different local port you use.
4. Enter the public URL and publishable key in .env.local. Never enter a service-role key, secret key, or database password in the frontend. No privileged database key is needed.
5. Register, confirm your email if required, and sign in. Open Profile to save a display name, preferred genres, region and language. Create collections there. Open a title to change its watchlist, favorite, watched, rating and collection memberships. Choose Unrated to clear a rating. History records titles manually marked Watched.
6. Test Forgot password with a real mailbox. Open the recovery link in a browser and submit a new password. For development, check spam and Supabase email limits if no email arrives.

### Private data model

| Table | Contents |
| --- | --- |
| profiles | One display name per auth user |
| preferences | Genre IDs, original language and region, initially IN |
| watchlist, favorites, watched | Separate sets keyed by user, media type and TMDB ID, each with a timestamp and compact title snapshot |
| ratings | Same title key with an integer score from 1 to 10 |
| collections | Per-owner UUID and unique collection name |
| collection_items | Owner, collection, media type and title key with a composite ownership constraint |

All eight tables enable Row Level Security. Only authenticated sessions receive table CRUD grants. The owner policy checks auth.uid() against user_id on reads, updates, inserts and deletes. A composite foreign key prevents referencing a collection owned by another user. User deletion cascades to private data. Removing a collection only cascades to its memberships. The application inserts profile and preference rows on first save. Review [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) before extending the schema.

## Explore the app

- Home, Movies, TV Shows and Discover provide shelves, autocomplete, filters, and detail links. TMDB title search supports fewer filters than Discover. Genre, language, minimum rating and sorting apply to the current search page. Use the description form or clear the title for catalog-wide discovery. TMDB browsing stops at 500 pages.
- Try “Hindi comedy under 2 hours”, “space adventure from 2014” or “a dark detective story”. The English rule engine recognizes genre, language, mood, year, minutes or hours, lower rating limits and selected themes. Live theme lookup uses TMDB keyword IDs. It cannot understand arbitrary prose or identify every film from a plot.
- Mood Match ranks results using preferences, mood, ratings, favorites and genre history. Explicit choices take priority over parsed text. Common English, Bengali and Banglish phrases are interpreted locally and can be adjusted with removable filters. Pick For Me shuffles up to two pages of matches, prioritizing the best eight, with previous and next controls for the current selection. Both skip watched titles. No paid model or external prompt processing is required.
- Movies Like This merges and deduplicates similarity and recommendation feeds. Blend adds cross-genre candidates and favors balanced connections to both films. Rich credits and keyword lookup is limited to ten candidates per exploration, in batches of three. Missing credits reduce the available matching signals.
- Movie Map loads Three.js only for a verified multi-film TMDB collection. Numbers show release order. Standalone titles retain Movies like this.
- Watch Order uses the selected film’s TMDB collection. Release order works for linked collections. Story timelines are manually curated in src/pages/Tools.jsx for selected series including Star Wars, The Matrix and Dune. Unmapped entries stay in release order. Compare supports two to four films.
- Streaming Guide (/ott) defaults to India and can filter subscription platforms. Title details group streaming, ads, free, rental and purchase options. Follow the supplied regional TMDB watch link to access legitimate providers. Availability can change and direct provider links are not always supplied.
- Protected routes include /profile, /watchlist and /favorites. Other routes include /movie/:id, /tv/:id, /discover, /movies, /tv, /login, /register, /forgot, /reset, /mood-match, /pick-for-me, /movies-like, /blend, /movie-map, /watch-order and /compare.

## Verify and deploy

```sh
npm test
npm run build
npm run preview
```

The tests use Node and PGlite, a local PostgreSQL engine with an isolated auth schema. They check recommendation behavior, request validation, mocked TMDB forwarding, schema execution and two-user access boundaries. They do not contact your production database.

For browser smoke tests, stop any server on 5173, build without service credentials, and install Chromium with `npx playwright-core install chromium` or set CHROME_PATH to your Chrome executable. Run `npm run test:browser`. The suite exercises fallback routes, missing images, interactions and isolated TMDB responses. Set REQUIRE_3D=1 to require a canvas on WebGL-capable machines.

### Vercel

1. Create a GitHub repository. Commit the extracted project contents with package.json at its root. Keep .env.local, node_modules and dist out of Git. Include the api and supabase folders, vercel.json and package-lock.json.
2. In [Vercel](https://vercel.com/new), import the repository. Select Vite, Node 24, install command npm ci, build command npm run build, output dist. Keep the root at the folder containing api.
3. Set the three variables in Project Settings for the appropriate environments. Mark TMDB_READ_TOKEN sensitive. Use separate Supabase projects for staging and production where possible. Redeploy after every environment change.
4. Deploy and add the production origin and exact /profile and /reset paths to Supabase Auth. The SPA rewrite excludes /api. Verify a hard refresh on /movie/693134 and /tv/1396 and check that the catalog endpoint returns JSON.
5. Before opening traffic, test registration, confirmation, recovery, account switching, persistence after refresh, streaming availability in India, trailers and live searches. Check provider terms, privacy disclosures and email deliverability. Set traffic limits on /api/catalog in Vercel Firewall according to your quota and monitor upstream 429s. The public proxy validates requests but has no distributed per-user quota.

## Source layout

- src/main.jsx handles routing, navigation, lazy loading and the error boundary.
- src/components/ui.jsx provides cards, search, dialogs, rails, feedback and shared controls.
- src/pages contains the home, catalog, details, account, discovery tools and Three.js scene.
- src/lib contains React hooks, account persistence, catalog queries, ranking rules and the editorial shelf.
- api/catalog.js is the credential boundary. vite.config.js mounts it locally.
- supabase/schema.sql contains the database and policies. tests contains unit, database and browser checks.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB. Metadata, artwork links and the attribution logo are from [TMDB](https://www.themoviedb.org). Streaming availability is provided by JustWatch via TMDB. Review [TMDB terms and attribution](https://developer.themoviedb.org/docs/faq) and [provider guidance](https://developer.themoviedb.org/reference/movie-watch-providers). Arrange appropriate licensing before commercial use. Film artwork, trademarks, trailers and other third-party materials remain with their respective owners.

### Web Series

Open /web-series for subscription streaming in the selected region. TMDB Discover TV and JustWatch availability supply the catalog. News, reality, soap and talk genres are excluded. The network filter covers selected streaming services. Licensed broadcast shows and originals from unlisted networks may be missing. TV Shows covers serials, reality, talk and other broadcast formats. Global search remains unfiltered. /pick-for-me?type=tv and /mood-match?type=tv use TV genres and episode length. Offline mode shows editorial titles without availability guarantees.

Web Series includes curated seasonal TV classics. Its independent spotlight advances every six seconds, with swipe, keyboard, pause and reduced-motion support. The regional grid below uses subscription availability. The catalog splits mixed network results by curated IDs, format, episode count and season length. This heuristic can misclassify unusual shows. Unverified titles are omitted and TMDB page numbers are preserved.

The homepage spotlight advances every six seconds while visible. The upcoming rows use TMDB primary release and series premiere dates for the next 7, 30 (default) or 180 days. They combine Indian and worldwide feeds, refresh every 15 minutes while active and roll over at midnight in India. Dates are subject to TMDB schedule changes and are not regional streaming guarantees.
