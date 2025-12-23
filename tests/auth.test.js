import request from "supertest";
import { describe, it, expect } from "vitest";
import { createApp } from "../src/app.js";

const API_TOKEN = "test-api-token";

function createTestApp() {
  const getGraph = async () => ({
    actorToMovies: new Map(),
    actorToRoles: new Map(),
    characterToActors: new Map(),
    actorKeyToDisplay: new Map()
  });

  const getStatus = () => ({
    cached: false,
    building: false,
    lastBuiltAt: null,
    lastBuildDurationMs: null,
    lastBuildError: null
  });

  return createApp({ getGraph, getStatus, apiToken: API_TOKEN });
}

describe("API authentication", () => {
  it("rejects requests without a token", async () => {
    const app = createTestApp();
    await request(app).get("/moviesPerActor").expect(401);
  });

  it("rejects requests with an invalid token", async () => {
    const app = createTestApp();
    await request(app)
      .get("/actorsWithMultipleCharacters")
      .set("Authorization", "Bearer wrong")
      .expect(401);
  });

  it("allows requests with a valid token", async () => {
    const app = createTestApp();
    const res = await request(app)
      .get("/charactersWithMultipleActors")
      .set("Authorization", `Bearer ${API_TOKEN}`)
      .expect(200);
    expect(res.body).toEqual({});
  });

  it("returns health when authorized", async () => {
    const app = createTestApp();
    const res = await request(app)
      .get("/health")
      .set("Authorization", API_TOKEN)
      .expect(200);
    expect(res.body.status).toBe("ok");
  });
});
