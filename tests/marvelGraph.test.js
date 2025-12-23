import { describe, it, expect, vi, afterEach } from "vitest";
import { createGraphStore } from "../src/services/graphStore.js";

import {
  buildMarvelGraph,
  formatMoviesPerActor,
  formatCharactersWithMultipleActors,
  formatActorsWithMultipleCharacters
} from "../src/services/marvelGraph.js";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("buildMarvelGraph", () => {
  it("builds maps for provided actors and movies", async () => {
    const movies = { "Iron Man": 1726, "Thor": 10195 };
    const actors = ["Robert Downey Jr.", "Chris Hemsworth", "Chris Evans"];

    const castByMovieId = {
      1726: [
        { name: "Robert Downey Jr.", character: "Tony Stark / Iron Man" },
        { name: "Terrence Howard", character: "James Rhodes" }
      ],
      10195: [
        { name: "Chris Hemsworth", character: "Thor" },
        { name: "Tom Hiddleston", character: "Loki" }
      ]
    };

    global.fetch = vi.fn(async url => {
      const idMatch = String(url).match(/movie\/(\d+)/);
      const id = Number(idMatch?.[1]);
      const cast = castByMovieId[id] || [];
      return {
        ok: true,
        json: async () => ({ cast }),
        text: async () => ""
      };
    });

    const graph = await buildMarvelGraph({
      movies,
      actors,
      apiKey: "test-key",
      concurrency: 2
    });

    expect(Array.from(graph.actorToMovies.get("robert downey jr"))).toEqual(["Iron Man"]);
    expect(Array.from(graph.actorToMovies.get("chris hemsworth"))).toEqual(["Thor"]);
    expect(graph.actorToMovies.has("chris evans")).toBe(false);

    expect(graph.actorToRoles.get("robert downey jr")).toEqual([
      { movieName: "Iron Man", characterName: "Tony Stark / Iron Man" }
    ]);

    expect(graph.characterToActors.get("Thor")).toEqual([
      { movieName: "Thor", actorName: "Chris Hemsworth" }
    ]);

    expect(graph.actorKeyToDisplay.get("robert downey jr")).toBe("Robert Downey Jr.");
  });

  it("still builds a graph when concurrency is 0 (falls back to 1 worker)", async () => {
    const movies = { "Iron Man": 1726 };
    const actors = ["Robert Downey Jr."];

    const castByMovieId = {
      1726: [{ name: "Robert Downey Jr.", character: "Tony Stark / Iron Man" }]
    };

    global.fetch = vi.fn(async url => {
      const idMatch = String(url).match(/movie\/(\d+)/);
      const id = Number(idMatch?.[1]);
      const cast = castByMovieId[id] || [];
      return {
        ok: true,
        json: async () => ({ cast }),
        text: async () => ""
      };
    });

    const graph = await buildMarvelGraph({
      movies,
      actors,
      apiKey: "test-key",
      concurrency: 0
    });

    expect(graph.actorToMovies.has("robert downey jr")).toBe(true);
    expect(Array.from(graph.actorToMovies.get("robert downey jr"))).toEqual(["Iron Man"]);
  });

  it("continues building when one movie fails (best-effort) and returns results from others", async () => {
    const movies = { "Good Movie": 111, "Bad Movie": 222 };
    const actors = ["Robert Downey Jr."];

    global.fetch = vi.fn(async url => {
      const idMatch = String(url).match(/movie\/(\d+)/);
      const id = Number(idMatch?.[1]);

      if (id === 222) {
        return {
          ok: false,
          status: 500,
          json: async () => ({}),
          text: async () => "server error"
        };
      }

      if (id === 111) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            cast: [{ name: "Robert Downey Jr.", character: "Tony Stark / Iron Man" }]
          }),
          text: async () => ""
        };
      }

      return { ok: true, status: 200, json: async () => ({ cast: [] }), text: async () => "" };
    });

    const graph = await buildMarvelGraph({
      movies,
      actors,
      apiKey: "test-key",
      concurrency: 2
    });


    expect(Array.from(graph.actorToMovies.get("robert downey jr"))).toEqual(["Good Movie"]);

    expect(global.fetch).toHaveBeenCalled();
    const calledUrls = global.fetch.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some(u => u.includes("/movie/111/credits"))).toBe(true);
    expect(calledUrls.some(u => u.includes("/movie/222/credits"))).toBe(true);
  });
});

describe("format helpers", () => {
  it("formats movies per actor alphabetically", () => {
    const actorToMovies = new Map([
      ["alpha", new Set(["B", "A"])],
      ["beta", new Set(["C"])],
    ]);
    const actorKeyToDisplay = new Map([
      ["alpha", "Alpha Actor"],
      ["beta", "Beta Actor"],
    ]);

    const result = formatMoviesPerActor(actorToMovies, actorKeyToDisplay);
    expect(result).toEqual({
      "Alpha Actor": ["A", "B"],
      "Beta Actor": ["C"]
    });
  });

  it("formats only characters with multiple distinct actors and dedupes entries", () => {
    const characterToActors = new Map([
      ["Loki", [
        { movieName: "Thor", actorName: "Tom Hiddleston" },
        { movieName: "Thor", actorName: "Tom Hiddleston" },
        { movieName: "Thor", actorName: "Richard E. Grant" },
      ]],
      ["Coulson", [
        { movieName: "Thor", actorName: "Clark Gregg" },
      ]]
    ]);

    const result = formatCharactersWithMultipleActors(characterToActors);
    expect(result).toEqual({
      Loki: [
        { movieName: "Thor", actorName: "Richard E. Grant" },
        { movieName: "Thor", actorName: "Tom Hiddleston" },
      ]
    });
  });

  it("formats only actors that played multiple characters and dedupes roles", () => {
    const actorToRoles = new Map([
      ["scarlett", [
        { movieName: "Avengers", characterName: "Black Widow" },
        { movieName: "Avengers", characterName: "Black Widow" },
        { movieName: "Asteroid City", characterName: "Midge" },
      ]],
      ["single", [
        { movieName: "Movie", characterName: "Only Role" },
      ]]
    ]);
    const actorKeyToDisplay = new Map([["scarlett", "Scarlett Johansson"]]);

    const result = formatActorsWithMultipleCharacters(actorToRoles, actorKeyToDisplay);
    expect(result).toEqual({
      "Scarlett Johansson": [
        { movieName: "Asteroid City", characterName: "Midge" },
        { movieName: "Avengers", characterName: "Black Widow" },
      ]
    });
  });
});


describe("GraphStore background refresh", () => {
  it("returns cached graph and triggers background rebuild when close to expiry", async () => {
    const buildFn = vi.fn(async () => {
      await new Promise(r => setTimeout(r, 20));
      return { graph: "fresh" };
    });

    const store = createGraphStore({
      ttlMs: 100,          
      refreshCache: 80,    
      buildFn
    });

    const first = await store.getGraph();
    expect(first).toEqual({ graph: "fresh" });
    expect(buildFn).toHaveBeenCalledTimes(1);

    await new Promise(r => setTimeout(r, 30));

    const second = await store.getGraph();

    expect(second).toEqual(first);

    await new Promise(r => setTimeout(r, 50));

    expect(buildFn).toHaveBeenCalledTimes(2);
  });
});
