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

describe("Manager Team Progress MVC Tests", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/manager/progress rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/manager/progress");
    expect(res.status).toBe(401);
  });

  it("GET /api/manager/progress rejects Employee role with 403", async () => {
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
      .get("/api/manager/progress")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it("GET /api/manager/progress rejects Manager without department with 403", async () => {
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
      .get("/api/manager/progress")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toContain("No active department");
  });

  it("GET /api/manager/progress validates date and employeeId filters with 400", async () => {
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
      return { rows: [] };
    });

    const badDate = await request(app)
      .get("/api/manager/progress?startDate=07-12-2026")
      .set("Authorization", `Bearer ${token}`);
    expect(badDate.status).toBe(400);

    const badEmp = await request(app)
      .get("/api/manager/progress?employeeId=not-a-uuid")
      .set("Authorization", `Bearer ${token}`);
    expect(badEmp.status).toBe(400);
  });

  it("GET /api/manager/progress returns filtered department progress, summary, and teamSummary", async () => {
    const token = signToken("mgr-user-1", "Manager");
    const empUuid = "11111111-1111-4111-8111-111111111111";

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

      if (sql.includes("FROM combined_progress p") && sql.includes("ORDER BY p.progress_date DESC")) {
        expect(sql).toContain("FROM public.daily_progress");
        expect(sql).toContain("FROM public.employee_daily_progress");
        expect(params).toContain(empUuid);
        expect(params).toContain("2026-12-01");
        return {
          rows: [
            {
              id: "22222222-2222-4222-8222-222222222222",
              employee_id: empUuid,
              full_name: "Disha",
              employee_name: "Disha",
              email: "disha@gmail.com",
              designation: "Software Developer",
              department: "Software & Operations",
              progress_date: "2026-12-07",
              work_summary: "Implemented team progress dashboard filters",
              completed_work: "Backend API",
              pending_work: "Unit tests",
              blockers: "Need QA review",
              hours_worked: 7.5,
              created_at: "2026-12-07T06:00:00.000Z",
              updated_at: "2026-12-07T06:00:00.000Z",
            },
          ],
        };
      }

      if (sql.includes("AS total_reports")) {
        return {
          rows: [
            {
              total_reports: 3,
              today_reports: 1,
              active_today_members: 1,
              blocker_reports: 1,
              total_hours: 21.5,
            },
          ],
        };
      }

      if (sql.includes("GROUP BY e.id")) {
        return {
          rows: [
            {
              id: empUuid,
              full_name: "Disha",
              email: "disha@gmail.com",
              designation: "Software Developer",
              department: "Software & Operations",
              report_count: 2,
              total_hours: 15,
              submitted_today: true,
              last_report_date: "2026-12-07",
            },
          ],
        };
      }

      return { rows: [] };
    });

    const res = await request(app)
      .get(
        `/api/manager/progress?employeeId=${empUuid}&startDate=2026-12-01&hasBlockers=true`
      )
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      department: "Software & Operations",
      count: 1,
      summary: {
        totalReports: 3,
        todayReports: 1,
        activeTodayMembers: 1,
        blockerReports: 1,
        totalHours: 21.5,
        teamSize: 1,
      },
    });
    expect(res.body.progress[0].full_name).toBe("Disha");
    expect(res.body.teamSummary[0].submittedToday).toBe(true);
  });

  it("GET /api/manager/progress/:id handles invalid UUID, 404, and 200", async () => {
    const token = signToken("mgr-user-1", "Manager");
    const entryUuid = "33333333-3333-4333-8333-333333333333";
    const missingUuid = "44444444-4444-4444-8444-444444444444";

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
      if (sql.includes("WHERE p.id::text = $1")) {
        if (params[0] === entryUuid) {
          return {
            rows: [
              {
                id: entryUuid,
                employee_id: "11111111-1111-4111-8111-111111111111",
                full_name: "Disha",
                progress_date: "2026-12-07",
                work_summary: "Daily update",
                hours_worked: 8,
              },
            ],
          };
        }
        return { rows: [] };
      }
      return { rows: [] };
    });

    const bad = await request(app)
      .get("/api/manager/progress/bad-id")
      .set("Authorization", `Bearer ${token}`);
    expect(bad.status).toBe(400);

    const notFound = await request(app)
      .get(`/api/manager/progress/${missingUuid}`)
      .set("Authorization", `Bearer ${token}`);
    expect(notFound.status).toBe(404);

    const ok = await request(app)
      .get(`/api/manager/progress/${entryUuid}`)
      .set("Authorization", `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.progress.id).toBe(entryUuid);
  });
});
