process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const app = require("../app");
const {
  updateMyPersonalInfo,
  uploadMyProfilePhoto,
} = require("../controllers/employeeProfileController");

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("Employee Profile MVC Endpoint & Controller Tests", () => {
  it("GET /api/employee-profile rejects missing Bearer token with 401", async () => {
    const response = await request(app).get("/api/employee-profile");
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
    expect(response.body.message).toContain("Authentication token is required");
  });

  it("PUT /api/employee-profile rejects invalid Bearer token with 401", async () => {
    const response = await request(app)
      .put("/api/employee-profile")
      .set("Authorization", "Bearer invalid-token-xyz")
      .send({ fullName: "Disha" });
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });

  it("PATCH /api/employee-profile/photo rejects missing Bearer token with 401", async () => {
    const response = await request(app)
      .patch("/api/employee-profile/photo")
      .send({ profilePhoto: "data:image/png;base64,AAAA" });
    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty("success", false);
  });

  it("updateMyPersonalInfo rejects short names, invalid phone numbers, and oversized addresses with 400", async () => {
    const shortNameRes = createMockRes();
    await updateMyPersonalInfo(
      { user: { id: "u-1" }, body: { fullName: "A" } },
      shortNameRes
    );
    expect(shortNameRes.statusCode).toBe(400);
    expect(shortNameRes.body.message).toContain("at least 2 characters");

    const invalidPhoneRes = createMockRes();
    await updateMyPersonalInfo(
      {
        user: { id: "u-1" },
        body: { fullName: "Disha Patil", phone: "abc@123" },
      },
      invalidPhoneRes
    );
    expect(invalidPhoneRes.statusCode).toBe(400);
    expect(invalidPhoneRes.body.message).toContain("valid phone number");

    const longAddrRes = createMockRes();
    await updateMyPersonalInfo(
      {
        user: { id: "u-1" },
        body: { fullName: "Disha Patil", address: "x".repeat(501) },
      },
      longAddrRes
    );
    expect(longAddrRes.statusCode).toBe(400);
    expect(longAddrRes.body.message).toContain("500 characters");
  });

  it("uploadMyProfilePhoto rejects unsupported image formats and oversized uploads with 400", async () => {
    const badFormatRes = createMockRes();
    await uploadMyProfilePhoto(
      {
        user: { id: "u-1" },
        body: { profilePhoto: "data:text/html;base64,PGgxPkhlbGxvPC9oMT4=" },
      },
      badFormatRes
    );
    expect(badFormatRes.statusCode).toBe(400);
    expect(badFormatRes.body.message).toContain("Unsupported image format");

    const oversizedBase64 = Buffer.alloc(2 * 1024 * 1024 + 64, 1).toString(
      "base64"
    );
    const oversizedRes = createMockRes();
    await uploadMyProfilePhoto(
      {
        user: { id: "u-1" },
        body: { profilePhoto: `data:image/png;base64,${oversizedBase64}` },
      },
      oversizedRes
    );
    expect(oversizedRes.statusCode).toBe(400);
    expect(oversizedRes.body.message).toContain("2 MB or smaller");
  });
});
