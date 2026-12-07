process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../app");
const pool = require("../config/db");

describe("Dashboard Summary Endpoint Tests", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/dashboard/summary rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(401);
  });

  it("GET /api/dashboard/summary resolves live tables/columns and returns all 6 KPIs plus charts and lists", async () => {
    const token = jwt.sign(
      { id: "admin-1", role: "Admin" },
      process.env.JWT_SECRET,
      { issuer: "payal-decor-api", expiresIn: "1h" }
    );
    const tableColumns = {
      invoices: [
        "id",
        "invoiceNo",
        "invoiceDate",
        "billToName",
        "grandTotal",
        "balance",
        "items",
        "createdAt",
      ],
      projects: [
        "id",
        "name",
        "customer_name",
        "status",
        "progress",
        "value",
        "createdAt",
      ],
      quotations: [
        "id",
        "quotationNo",
        "customerName",
        "grandTotal",
        "createdAt",
      ],
      crm: ["id", "businessName", "requirements", "category", "createdAt"],
      inventory_products: ["id", "itemName", "category", "price"],
      products: ["id", "name", "category", "price"],
      purchase_order_items: ["id", "category", "total_amount"],
      sales_orders: ["id", "orderNo", "customerName", "orderDate", "totalAmount"],
    };

    vi.spyOn(pool, "query").mockImplementation(async (sql, params = []) => {
      if (sql.includes("FROM public.users")) {
        return {
          rows: [
            {
              id: "admin-1",
              full_name: "Admin User",
              email: "admin@payaldecor.com",
              role: "Admin",
              department: "Management",
              is_active: true,
              must_change_password: false,
            },
          ],
        };
      }

      if (sql.includes("SELECT to_regclass")) {
        const target = String(params[0] || "");
        const exists = target.includes('"Invoice"') || target.includes('"LeadEnquiry"') ? null : target;
        return { rows: [{ t: exists }] };
      }

      if (sql.includes("information_schema.columns")) {
        const tbl = String(params[0] || "");
        return {
          rows: (tableColumns[tbl] || []).map((column_name) => ({ column_name })),
        };
      }

      if (sql.includes("WITH line_items AS")) {
        return {
          rows: [
            { name: "Modular Kitchen", amount: "420000", cnt: "4" },
            { name: "Wardrobe Systems", amount: "280000", cnt: "3" },
          ],
        };
      }

      if (sql.includes('SUM(') && sql.includes('FROM public."invoices"') && sql.includes("date_trunc('month', NOW())")) {
        return { rows: [{ cur: "250000", prev: "200000", total: "850000" }] };
      }

      if (sql.includes('FROM public."projects"') && sql.includes("FILTER (WHERE")) {
        return { rows: [{ cur: "3", prev: "2", total: "12" }] };
      }

      if (sql.includes('FROM public."quotations"') && sql.includes("FILTER (WHERE")) {
        return { rows: [{ cur: "5", prev: "4", total: "18" }] };
      }

      if (sql.includes('FROM public."invoices"') && sql.includes("FILTER (WHERE")) {
        return { rows: [{ cur: "4", prev: "2", total: "14" }] };
      }

      if (sql.includes('FROM public."invoices"') && sql.includes("AS t")) {
        return { rows: [{ t: "145000" }] };
      }

      if (sql.includes('FROM public."crm"') && sql.includes("FILTER (WHERE")) {
        return { rows: [{ cur: "6", prev: "3", total: "24" }] };
      }

      if (sql.includes("to_char(date_trunc('month'")) {
        const now = new Date();
        const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        return { rows: [{ ym: key, total: "250000" }] };
      }

      if (sql.includes('FROM public."projects"') && sql.includes("ORDER BY")) {
        return {
          rows: [
            {
              id: "proj-1",
              name: "Baner Residence",
              customer: "Meera Joshi",
              status: "OnHold",
              progress: 65,
              value: "450000",
            },
          ],
        };
      }

      if (sql.includes('FROM public."inventory_products"') && sql.includes("COUNT(*) AS cnt")) {
        return {
          rows: [
            { item: "Hardware", cnt: "14" },
            { item: "Side Legs", cnt: "6" },
          ],
        };
      }

      if (sql.includes('FROM public."invoices"') && sql.includes("AS no") && sql.includes("AS amount")) {
        return {
          rows: [
            {
              no: "INV-2026-001",
              customer: "Apex Hostels",
              due: "2026-11-15",
              amount: "95000",
            },
          ],
        };
      }

      if (sql.includes('FROM public."crm"') && sql.includes("ORDER BY")) {
        return {
          rows: [
            {
              id: "crm-1",
              customer: "Horizon Tech",
              detail: "Workstations",
              at: "2026-12-03T10:00:00.000Z",
            },
          ],
        };
      }

      if (sql.includes('FROM public."quotations"') && sql.includes("ORDER BY")) {
        return {
          rows: [
            {
              no: "QT-2026-27/010",
              customer: "Meera Joshi",
              at: "2026-12-02T09:00:00.000Z",
            },
          ],
        };
      }

      if (sql.includes('FROM public."invoices"') && sql.includes("LIMIT 3")) {
        return {
          rows: [
            {
              no: "INV-2026-014",
              customer: "Apex Hostels",
              at: "2026-12-04T08:00:00.000Z",
            },
          ],
        };
      }

      if (sql.includes('FROM public."sales_orders"') && sql.includes("LIMIT 3")) {
        return { rows: [] };
      }

      return { rows: [] };
    });

    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // 6 balanced KPIs
    expect(res.body.kpis.map((k) => k.key)).toEqual([
      "sales",
      "projects",
      "quotations",
      "invoices",
      "outstanding",
      "leads",
    ]);
    expect(res.body.kpis[0].value).toBe(850000);
    expect(res.body.outstandingTotal).toBe(145000);

    // Real category share and subtitles
    expect(res.body.salesByCategory).toEqual([
      { name: "Modular Kitchen", amount: 420000, value: 60 },
      { name: "Wardrobe Systems", amount: 280000, value: 40 },
    ]);

    // Normalized OnHold -> "On Hold"
    expect(res.body.topProjects[0]).toMatchObject({
      id: "proj-1",
      name: "Baner Residence",
      status: "On Hold",
      progress: 65,
      value: 450000,
    });

    // Combined activities sorted newest first
    expect(res.body.activities.map((a) => a.title)).toEqual([
      "Invoice generated",
      "New lead enquiry",
      "New Quotation created",
    ]);
  });
});
