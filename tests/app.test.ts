import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import type { Express } from "express";

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/rentnest_test";
  process.env.JWT_SECRET = "test-secret-that-is-at-least-thirty-two-characters";
  const module = await import("../src/app");
  app = module.app;
});

describe("RentNest API shell", () => {
  it("reports a structured health response", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Healthy");
  });

  it("returns the required structured error for unknown routes", async () => {
    const response = await request(app).get("/missing-route");
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Route GET /missing-route was not found",
      errorDetails: null,
    });
  });

  it("returns field-level validation errors", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({ email: "not-an-email" });
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Validation failed");
    expect(Array.isArray(response.body.errorDetails)).toBe(true);
  });

  it("publishes an OpenAPI document", async () => {
    const response = await request(app).get("/api-docs.json");
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.paths["/payments/checkout"]).toBeDefined();
  });
});
