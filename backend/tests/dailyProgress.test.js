process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const app = require("../app");

describe("Daily Progress MVC Endpoint Auth & Route Tests", () => {
  it("GET /api/daily-progress rejects missing Bearer token with 401", async () => {
    const response = await request(app).get("/api/daily-progress");
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
    expect(response.body.message).toContain("Authentication token is required");
  });

  it("POST /api/daily-progress rejects missing Bearer token with 401", async () => {
    const response = await request(app)
      .post("/api/daily-progress")
      .send({ work_summary: "Site visit completed" });
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });

  it("DELETE /api/daily-progress/test-id rejects invalid Bearer token with 401", async () => {
    const response = await request(app)
      .delete("/api/daily-progress/test-id")
      .set("Authorization", "Bearer invalid-token-xyz");
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });
});
