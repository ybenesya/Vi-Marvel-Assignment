import { movies, actors } from "./dataForQuestions.js";
import { buildMarvelGraph } from "./services/marvelGraph.js";
import { createGraphStore } from "./services/graphStore.js";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 3000;

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_CONCURRENCY = Number(process.env.TMDB_CONCURRENCY) || 5;
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS) || 10 * 60 * 1000;
const API_TOKEN = process.env.API_TOKEN;
const REFRESH_CACHE = Number(process.env.REFRESH_CACHE) || 60 * 1000;

if (!TMDB_API_KEY) {
  throw new Error("TMDB_API_KEY is not set");
}

const graphStore = createGraphStore({
  ttlMs: CACHE_TTL_MS,
  buildFn: () =>
    buildMarvelGraph({
      movies,
      actors,
      apiKey: TMDB_API_KEY,
      concurrency: TMDB_CONCURRENCY
    }), refreshCache:REFRESH_CACHE
});

const app = createApp({
  getGraph: graphStore.getGraph,
  getStatus: graphStore.getStatus,
  apiToken: API_TOKEN
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
