# Marvel Movies API

Node.js + Express service that builds a small Marvel knowledge graph from a curated movie list (`src/dataForQuestions.js`) and live cast data from The Movie Database (TMDB). It answers questions about which actors appeared where and when characters were played by multiple people.

---

## Prerequisites
- Node.js (v18+ recommended) and npm
- TMDB API key: https://developers.themoviedb.org/3/getting-started/introduction
- An `API_TOKEN` to secure all routes (including `/health`)

---

## Install and Run
```bash
npm install
npm start
```

The server will print `Server is running on port <PORT>`.

---

## Quickstart
1. Export `API_TOKEN` and `TMDB_API_KEY`, then start the server (`npm start`).
2. Hit any endpoint with the token in the Authorization header. Example:

```bash
API_TOKEN=your_api_token
curl -H "Authorization: Bearer ${API_TOKEN}" http://localhost:3000/moviesPerActor
```

Example (abbreviated) response:
```json
{
  "Robert Downey Jr.": [
    "Avengers: Endgame",
    "Iron Man",
    "Iron Man 2"
  ],
  "Chris Evans": [
    "Avengers: Endgame",
    "Captain America: Civil War"
  ]
}
```

If the header is missing or wrong, the API returns `401 Unauthorized`.

---

## Environment variables
| Variable | Required | Description | Default |
| :--- | :--- | :--- | :--- |
| `API_TOKEN` | Yes | Token required on every request (sent via `Authorization` header) | n/a |
| `TMDB_API_KEY` | Yes | TMDB API key used to fetch cast data | n/a |
| `PORT` | No | Port the server listens on | `3000` |
| `TMDB_CONCURRENCY` | No | Number of concurrent TMDB requests while building the graph | `5` |
| `CACHE_TTL_MS` | No | Time-to-live for the cached graph (ms) | `600000` (10 minutes) |
| `REFRESH_CACHE` | No | If the cache is this close to expiring (ms), rebuild in background | `60000` (1 minute) |

Examples:
```powershell
# Windows (PowerShell)
$env:PORT=3000
$env:API_TOKEN=your_api_token
$env:TMDB_API_KEY=your_tmdb_api_key
$env:TMDB_CONCURRENCY=5
$env:CACHE_TTL_MS=600000
$env:REFRESH_CACHE=60000
npm start
```

```bash
# macOS / Linux
PORT=3000 \
API_TOKEN=your_api_token \
TMDB_API_KEY=your_tmdb_api_key \
TMDB_CONCURRENCY=5 \
CACHE_TTL_MS=600000 \
REFRESH_CACHE=60000 \
npm start
```

### .env helper
Values are read from the current environment (no dotenv bundle). To keep them in a `.env` file locally:
```bash
# .env
API_TOKEN=your_api_token
TMDB_API_KEY=your_tmdb_api_key
PORT=3000
TMDB_CONCURRENCY=5
CACHE_TTL_MS=600000
REFRESH_CACHE=60000
```

- macOS / Linux: `set -a; source .env; set +a; npm start`
- Windows (PowerShell): `Get-Content .env | ForEach-Object { if ($_ -match '^(?<k>[^#=]+)=(?<v>.*)$') { Set-Item -Path Env:$($Matches.k.Trim()) -Value $Matches.v.Trim() } }; npm start`

### Authentication
Every route requires the `API_TOKEN`. Send it as `Authorization: Bearer <API_TOKEN>` (or the raw token value in `Authorization` if you prefer).

---

## API
Base URL: `http://localhost:<PORT>/`

- `GET /health` (authorized): returns cache status (whether the graph is cached, building, timestamps, and last error if any).
- `GET /moviesPerActor`: map of actor display name to a sorted list of movie titles they appeared in.
- `GET /actorsWithMultipleCharacters`: actors who played more than one character, with movie and character pairs.
- `GET /charactersWithMultipleActors`: characters portrayed by more than one actor, including movie context.

All responses are JSON. When the cache is near expiry, requests keep using the cached graph while a background rebuild runs.

---

## TMDB behavior & failure handling
- Credits requests timeout after ~8s; retry up to 3 times with exponential backoff when TMDB responds with rate limits (429), 5xx errors, or the request times out.
- If retries are exhausted for a movie, that entry is skipped, an error is logged, and the rest of the graph continues building (best effort).

---

## Cache lifecycle
- Graph builds at startup and is cached for `CACHE_TTL_MS` (default 10 minutes).
- Requests use the cached graph when present. The first request after expiry blocks until the rebuild finishes.
- When time-to-expiry is within `REFRESH_CACHE` (default 60 seconds) and no build is in flight, a background rebuild kicks off while requests continue using the cached data.

---

## Logging & observability
- Console logs note cache decisions (time-to-expiry vs `REFRESH_CACHE`), when builds start, and how long they take.
- TMDB fetch failures and route errors are printed to stderr; the system skips only the failing movie.
- `/health` reports `{ cached, building, lastBuiltAt, lastBuildDurationMs, lastBuildError }` to help monitor cache state.

---

## Postman Collection
- Import `postman/Vi-Marvel.postman_collection.json` into Postman.
- Set collection variables:
  - `baseUrl`: defaults to `http://localhost:3000`
  - `apiToken`: your `API_TOKEN` (collection auth is preconfigured as Bearer)
- Run any request after starting the server; all routes require the token.

---

## Development Notes
- Graph data is built from the movie list and cast fetched from TMDB at startup; failures for individual movies are logged and the rest continue (best effort).
- Cache TTL and background refresh behavior are controlled via `CACHE_TTL_MS` and `REFRESH_CACHE` in `src/services/graphStore.js`.
- To adjust movies or actors in scope, edit `src/dataForQuestions.js`.

---

## Testing
```bash
npm test
```
Runs the Vitest suite covering authentication, graph building, formatting helpers, and cache refresh behavior.
