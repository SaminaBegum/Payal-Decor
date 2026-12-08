process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");
const pool = require("../config/db");

function signToken(id, role) {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    issuer: "payal-decor-api",
    expiresIn: "1h",
  });
}

describe("Manager Team Overview MVC Tests", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/manager/team rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/manager/team");
    expect(res.status).toBe(401);
  });

  it("GET /api/manager/team rejects Employee role with 403", async () => {
    const token = signToken("emp-user-1", "Employee");
    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [
        {
          id: "emp-user-1",
          full_name: "Employee User",
          email: "emp@example.com",
          role: "Employee",
          department: "Software & Operations",
          is_active: true,
          must_change_password: false,
        },
      ],
    });

    const res = await request(app)
      .get("/api/manager/team")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it("GET /api/manager/team rejects Manager without department with 403", async () => {
    const token = signToken("mgr-user-1", "Manager");
    vi.spyOn(pool, "query").mockImplementation(async (sql) => {
      if (sql.includes("FROM public.users")) {
        return {
          rows: [
            {
              id: "mgr-user-1",
              full_name: "Manager User",
              email: "mgr@example.com",
              role: "Manager",
              department: null,
              is_active: true,
              must_change_password: false,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const res = await request(app)
      .get("/api/manager/team")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toContain("No active department");
  });

  it("GET /api/manager/team returns active department employees, designations, and summary", async () => {
    const token = signToken("mgr-user-1", "Manager");
    const empId = "11111111-1111-4111-8111-111111111111";

    vi.spyOn(pool, "query").mockImplementation(async (sql, params = []) => {
      if (sql.includes("FROM public.users")) {
        return {
          rows: [
            {
              id: "mgr-user-1",
              full_name: "Manager Software Test",
              email: "manager.qa.test@payaldecor.com",
              role: "Manager",
              department: "Software & Operations",
              is_active: true,
              must_change_password: false,
            },
          ],
        };
      }

      if (sql.includes("SELECT e.department")) {
        return { rows: [{ department: "Software & Operations" }] };
      }

      if (sql.includes("SELECT DISTINCT TRIM(e.designation)")) {
        return {
          rows: [
            { designation: "QA Engineer" },
            { designation: "Software Developer" },
          ],
        };
      }

      if (sql.includes("AS today_attendance_status")) {
        expect(params).toContain("Software Developer");
        expect(params).toContain("%disha%");
        return {
          rows: [
            {
              id: empId,
              user_id: "u-1",
              full_name: "Disha",
              email: "disha@gmail.com",
              phone: "9876543210",
              address: "Pune",
              designation: "Software Developer",
              department: "Software & Operations",
              joining_date: "2026-12-01",
              profile_photo: null,
              status: "Active",
              total_tasks: 4,
              active_tasks: 2,
              completed_tasks: 2,
              blocked_tasks: 0,
              progress_count: 3,
              last_progress_date: "2026-12-07",
              today_check_in: "2026-12-08T04:00:00.000Z",
              today_check_out: null,
              today_attendance_status: "Present",
              pending_leaves: 1,
            },
          ],
        };
      }

      return { rows: [] };
    });

    const res = await request(app)
      .get("/api/manager/team?search=Disha&designation=Software%20Developer")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      department: "Software & Operations",
      count: 1,
      designations: ["QA Engineer", "Software Developer"],
      summary: {
        totalEmployees: 1,
        presentToday: 1,
        totalActiveTasks: 2,
        completedTasks: 2,
        pendingLeaves: 1,
        designationsCount: 2,
      },
    });
    expect(res.body.employees[0].full_name).toBe("Disha");
  });

  it("GET /api/manager/team/:id handles invalid UUID, 404, and 200 detail payload", async () => {
    const token = signToken("mgr-user-1", "Manager");
    const empId = "11111111-1111-4111-8111-111111111111";
    const missingId = "99999999-9999-4999-8999-999999999999";

    vi.spyOn(pool, "query").mockImplementation(async (sql, params = []) => {
      if (sql.includes("FROM public.users")) {
        return {
          rows: [
            {
              id: "mgr-user-1",
              full_name: "Manager Software Test",
              email: "manager.qa.test@payaldecor.com",
              role: "Manager",
              department: "Software & Operations",
              is_active: true,
              must_change_password: false,
            },
          ],
        };
      }

      if (sql.includes("SELECT e.department")) {
        return { rows: [{ department: "Software & Operations" }] };
      }

      if (sql.includes("WHERE e.id::text = $1")) {
        if (params[0] === empId) {
          return {
            rows: [
              {
                id: empId,
                full_name: "Disha",
                email: "disha@gmail.com",
                designation: "Software Developer",
                department: "Software & Operations",
                status: "Active",
              },
            ],
          };
        }
        return { rows: [] };
      }

      if (sql.includes("FROM public.operation_tasks")) {
        return {
          rows: [
            {
              id: "t-1",
              taskId: "OPS-1",
              workstream: "Frontend",
              taskActivity: "Build UI",
              priority: "High",
              status: "In Progress",
              targetDate: "2026-12-10",
            },
          ],
        };
      }

      if (sql.includes("FROM public.employee_attendance")) {
        return { rows: [] };
      }

      if (sql.includes("FROM combined_progress")) {
        return { rows: [] };
      }

      if (sql.includes("FROM public.employee_leaves")) {
        return { rows: [] };
      }

      return { rows: [] };
    });

    const bad = await request(app)
      .get("/api/manager/team/bad-id")
      .set("Authorization", `Bearer ${token}`);
    expect(bad.status).toBe(400);

    const notFound = await request(app)
      .get(`/api/manager/team/${missingId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(notFound.status).toBe(404);

    const ok = await request(app)
      .get(`/api/manager/team/${empId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.employee.full_name).toBe("Disha");
    expect(ok.body.employee.recentTasks).toHaveLength(1);
  });
});
