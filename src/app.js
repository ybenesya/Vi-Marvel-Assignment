import express from "express";
import { createMarvelRoutes } from "./routes/marvelRoutes.js";

function extractTokenFromRequest(req) {
  const authHeader = req.get("authorization") || "";

  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice("bearer ".length).trim();
  }

  return authHeader.trim();
}

export function createApp({
  getGraph,
  getStatus,
  apiToken = process.env.API_TOKEN
} = {}) {
  if (!apiToken) {
    throw new Error("API_TOKEN is not set");
  }

  if (typeof getGraph !== "function" || typeof getStatus !== "function") {
    throw new Error("createApp requires getGraph and getStatus functions");
  }

  const app = express();

  app.use((req, res, next) => {
    const provided = extractTokenFromRequest(req);
    const valid = provided && provided === apiToken;

    if (!valid) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    next();
  });

  app.use("/", createMarvelRoutes(getGraph));

  app.get("/health", (req, res) => {
    res.json({
      status: "ok",
      graph: getStatus()
    });
  });

  return app;
}
