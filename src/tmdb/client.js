const TMDB_BASE = "https://api.themoviedb.org/3";

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function fetchMovieCredits(
  movieId,
  apiKey,
  {
    timeoutMs = 8000,
    maxRetries = 3,
    baseDelayMs = 300
  } = {}
) {
  const tmdbUrl = new URL(`${TMDB_BASE}/movie/${movieId}/credits`);
  tmdbUrl.searchParams.set("api_key", apiKey);

  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const creditsRes = await fetch(tmdbUrl, {
        signal: controller.signal
      });

      if (creditsRes.ok) {
        return await creditsRes.json();
      }

      const creditText = await creditsRes.text().catch(() => "");
      const status = creditsRes.status;

      const retryable =
        status === 429 || (status >= 500 && status <= 599);

      if (!retryable || attempt >= maxRetries) {
        throw new Error(
          `TMDB credits failed (${status}): ${creditText}`
        );
      }

      const delay = baseDelayMs * 2 ** attempt;
      await sleep(delay);
      attempt += 1;
    } catch (err) {
      const isAbort = err.name === "AbortError";

      if (!isAbort || attempt >= maxRetries) {
        throw err;
      }

      const delay = baseDelayMs * 2 ** attempt;
      await sleep(delay);
      attempt += 1;
    } finally {
      clearTimeout(timer);
    }
  }
}
