import { fetchMovieCredits } from "../tmdb/client.js";

function normalizeKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanDisplay(str) {
  return String(str || "").trim();
}

export async function buildMarvelGraph({ movies, actors, apiKey, concurrency = 5 }) {
  const movieEntries = Object.entries(movies); 

  const safeConcurrency =
    Number.isFinite(concurrency) && concurrency > 0
      ? Math.floor(concurrency)
      : 1;


  const actorKeyToDisplay = new Map();
  for (const a of actors) {
    const display = cleanDisplay(a);
    const key = normalizeKey(display);
    actorKeyToDisplay.set(key, display);
  }

  const actorSet = new Set(actorKeyToDisplay.keys());

  const actorToMovies = new Map();      
  const actorToRoles = new Map();       
  const characterToActors = new Map();  

  const addActorMovie = (actorKey, movieName) => {
    if (!actorToMovies.has(actorKey)) actorToMovies.set(actorKey, new Set());
    actorToMovies.get(actorKey).add(movieName);
  };

  const addActorRole = (actorKey, movieName, characterNameDisplay) => {
    if (!actorToRoles.has(actorKey)) actorToRoles.set(actorKey, []);
    actorToRoles.get(actorKey).push({ movieName, characterName: characterNameDisplay });
  };

  const addCharacterActor = (characterNameDisplay, movieName, actorNameDisplay) => {
    if (!characterToActors.has(characterNameDisplay)) characterToActors.set(characterNameDisplay, []);
    characterToActors.get(characterNameDisplay).push({ movieName, actorName: actorNameDisplay });
  };


  let idx = 0;
    const workers = Array.from({ length: safeConcurrency }, async () => {
    while (idx < movieEntries.length) {
      const current = idx++;
      const [movieName, movieId] = movieEntries[current];

      try {
        const credits = await fetchMovieCredits(movieId, apiKey);
        const cast = Array.isArray(credits?.cast) ? credits.cast : [];

        for (const c of cast) {
          const actorDisplayFromTmdb = cleanDisplay(c?.name);
          const actorKey = normalizeKey(actorDisplayFromTmdb);

          const characterDisplay = cleanDisplay(c?.character);

          if (characterDisplay && actorDisplayFromTmdb) {
            addCharacterActor(characterDisplay, movieName, actorDisplayFromTmdb);
          }

          if (actorSet.has(actorKey)) {
            const actorDisplay = actorKeyToDisplay.get(actorKey) || actorDisplayFromTmdb;

            addActorMovie(actorKey, movieName);
            if (characterDisplay) addActorRole(actorKey, movieName, characterDisplay);
          }
        }
      } catch (err) {
        console.error(
          `[buildMarvelGraph] Failed to fetch credits for "${movieName}" (id=${movieId}):`,
          err
        );
        continue;
      }
    }
  });

  await Promise.all(workers);


  return { actorToMovies, actorToRoles, characterToActors, actorKeyToDisplay };
}

export function formatMoviesPerActor(actorToMovies, actorKeyToDisplay) {
  const out = {};

  const actorKeysSorted = Array.from(actorToMovies.keys()).sort((a, b) =>
    a.localeCompare(b)
  );

  for (const actorKey of actorKeysSorted) {
    const displayActor = actorKeyToDisplay?.get(actorKey) || actorKey;
    out[displayActor] = Array.from(actorToMovies.get(actorKey)).sort();
  }

  return out;
}

export function formatCharactersWithMultipleActors(characterToActors) {
  const out = {};

  const charactersSorted = Array.from(characterToActors.keys()).sort((a, b) =>
    a.localeCompare(b)
  );

  for (const character of charactersSorted) {
    const entries = characterToActors.get(character);

    const distinctActors = new Set(entries.map(e => e.actorName));
    if (distinctActors.size <= 1) continue;

    const seenEntries = new Set();
    const dedupedEntries = [];
    for (const e of entries) {
      const key = `${e.movieName}|${e.actorName}`;
      if (!seenEntries.has(key)) {
        seenEntries.add(key);
        dedupedEntries.push(e);
      }
    }

    dedupedEntries.sort((x, y) => {
      const byMovie = x.movieName.localeCompare(y.movieName);
      if (byMovie !== 0) return byMovie;
      return x.actorName.localeCompare(y.actorName);
    });

    out[character] = dedupedEntries;
  }

  return out;
}

export function formatActorsWithMultipleCharacters(actorToRoles, actorKeyToDisplay) {
  const out = {};

  const actorKeysSorted = Array.from(actorToRoles.keys()).sort((a, b) =>
    a.localeCompare(b)
  );

  for (const actorKey of actorKeysSorted) {
    const roles = actorToRoles.get(actorKey);

    const distinctCharacters = new Set(roles.map(r => r.characterName));
    if (distinctCharacters.size <= 1) continue;

    const seenRoles = new Set();
    const dedupedRoles = [];
    for (const r of roles) {
      const key = `${r.movieName}|${r.characterName}`;
      if (!seenRoles.has(key)) {
        seenRoles.add(key);
        dedupedRoles.push(r);
      }
    }

    dedupedRoles.sort((x, y) => {
      const byMovie = x.movieName.localeCompare(y.movieName);
      if (byMovie !== 0) return byMovie;
      return x.characterName.localeCompare(y.characterName);
    });

    const displayActor = actorKeyToDisplay?.get(actorKey) || actorKey;
    out[displayActor] = dedupedRoles;
  }

  return out;
}
