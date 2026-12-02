process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const app = require("../app");

describe("Employee Projects Endpoint Auth & Route Tests", () => {
  it("GET /api/employee-projects rejects missing Bearer token with 401", async () => {
    const response = await request(app).get("/api/employee-projects");
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
    expect(response.body.message).toContain("Authentication token is required");
  });

  it("PATCH /api/employee-projects/prj-01/status rejects missing Bearer token with 401", async () => {
    const response = await request(app)
      .patch("/api/employee-projects/prj-01/status")
      .send({ status: "Completed" });
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });

  it("PATCH /api/employee-projects/prj-01/deliverables rejects invalid token with 401", async () => {
    const response = await request(app)
      .patch("/api/employee-projects/prj-01/deliverables")
      .set("Authorization", "Bearer invalid-token-abc")
      .send({ deliverables: [] });
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });

  it("POST /api/employee-projects/prj-01/notes rejects missing Bearer token with 401", async () => {
    const response = await request(app)
      .post("/api/employee-projects/prj-01/notes")
      .send({ note: "Test site update" });
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });
});
