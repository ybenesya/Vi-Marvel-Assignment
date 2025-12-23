import { createTTLCache } from "./cache.js";

export function createGraphStore({
  ttlMs,
  buildFn,
  refreshCache  
}) {
  if (typeof buildFn !== "function") {
    throw new Error("createGraphStore requires a buildFn function");
  }

  const cacheGraph = createTTLCache(ttlMs);
  let inFlightPromise = null;

  let lastBuiltAt = null;
  let lastBuildDurationMs = null;
  let lastBuildError = null;

  function startBuild({ background }) {
    const startedAt = Date.now();
    console.log(
      background
        ? "[GraphStore] Cache near expiry → refreshing graph in background..."
        : "[GraphStore] Cache miss → building graph..."
    );

    inFlightPromise = (async () => {
      const graph = await buildFn();
      cacheGraph.set(graph);

      lastBuiltAt = new Date();
      lastBuildDurationMs = Date.now() - startedAt;
      lastBuildError = null;

      console.log(`[GraphStore] Graph built in ${lastBuildDurationMs}ms`);
      return graph;
    })();

    if (background) {
      inFlightPromise
        .catch(err => {
          lastBuildError = err?.message || String(err);
          console.error("[GraphStore] Background build failed:", err);
        })
        .finally(() => {
          inFlightPromise = null;
        });
    }

    return inFlightPromise;
  }

  async function getGraph() {
    const now = Date.now();

    const cachedMeta = cacheGraph.getWithMeta?.();
    const cached = cachedMeta?.value ?? cacheGraph.get();

    if (cached) {
      if (cachedMeta?.expiresAt) {
        const timeToExpiry = cachedMeta.expiresAt - now;
        console.log("[GraphStore] timeToExpiry(ms) =", timeToExpiry, "refreshCache(ms) =", refreshCache);

        if (timeToExpiry <= refreshCache && !inFlightPromise) {
          startBuild({ background: true });
        }
      }

      return cached;
    }

    if (inFlightPromise) return inFlightPromise;

    startBuild({ background: false });

    try {
      return await inFlightPromise;
    } catch (err) {
      lastBuildError = err?.message || String(err);
      console.error("[GraphStore] Build failed:", err);
      throw err;
    } finally {
      inFlightPromise = null;
    }
  }

  function invalidate() {
    cacheGraph.set(null);
    inFlightPromise = null;
  }

  function getStatus() {
    return {
      cached: Boolean(cacheGraph.get()),
      building: Boolean(inFlightPromise),
      lastBuiltAt: lastBuiltAt ? lastBuiltAt.toISOString() : null,
      lastBuildDurationMs,
      lastBuildError
    };
  }

  return { getGraph, invalidate, getStatus };
}
