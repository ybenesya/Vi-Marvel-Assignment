import express from "express";

import {
  formatMoviesPerActor,
  formatActorsWithMultipleCharacters,
  formatCharactersWithMultipleActors
} from "../services/marvelGraph.js";

const router = express.Router();

async function handleRoute(res, fn) {
  try {
    const result = await fn();
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Internal Server Error" });
  }
}


export function createMarvelRoutes(getGraph) {
  router.get("/moviesPerActor", (req, res) =>
  handleRoute(res, async () => {
    const { actorToMovies ,actorKeyToDisplay } = await getGraph();
    return formatMoviesPerActor(actorToMovies,actorKeyToDisplay );
  })
);

router.get("/actorsWithMultipleCharacters", (req, res) =>
  handleRoute(res, async () => {
    const { actorToRoles,actorKeyToDisplay  } = await getGraph();
    return formatActorsWithMultipleCharacters(actorToRoles,actorKeyToDisplay );
  })
);

router.get("/charactersWithMultipleActors", (req, res) =>
  handleRoute(res, async () => {
    const { characterToActors } = await getGraph();
    return formatCharactersWithMultipleActors(characterToActors);
  })
);


  return router;
}
