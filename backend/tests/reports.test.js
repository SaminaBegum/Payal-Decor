process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const app = require("../app");
const pool = require("../config/db");
const reportsModel = require("../models/reportsModel");

describe("Reports Module Endpoint & Query Tests", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/reports/modules omits Executive Overview (General) and includes crm, inventory, dispatch, admin", async () => {
    const res = await request(app).get("/api/reports/modules");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const ids = res.body.modules.map((m) => m.id);
    expect(ids).not.toContain("all");
    expect(ids).toContain("crm");
    expect(ids).toContain("inventory");
    expect(ids).toContain("dispatch");
    expect(ids).toContain("admin");
  });

  it("GET /api/reports?module=crm returns CRM leads from public.crm", async () => {
    const querySpy = vi.spyOn(pool, "query").mockImplementation(async (sql) => {
      expect(sql).toContain("public.crm");
      if (sql.includes("COUNT(*) AS total_leads")) {
        return {
          rows: [
            {
              total_leads: "2",
              converted_leads: "1",
              new_leads: "0",
              active_leads: "1",
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: "lead-1",
            source: "Meta Ads",
            businessName: "Apex Hostels",
            category: "Hostel",
            primaryPhone: "9876543210",
            secondaryEmail: "apex@example.com",
            locality: "Baner",
            effective_status: "Contacted",
            requirements: "50 Bunk Beds",
            created_date: "2026-12-01",
          },
        ],
      };
    });

    const res = await request(app).get("/api/reports?module=crm&refresh=true");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.module).toBe("crm");
    expect(res.body.data.isInProgress).toBe(false);
    expect(res.body.data.records).toHaveLength(1);
    expect(res.body.data.records[0].name).toBe("Apex Hostels");
    expect(res.body.data.records[0].status).toBe("Contacted");
    expect(querySpy).toHaveBeenCalled();
  });

  it("GET /api/reports?module=inventory returns inventory items from public.inventory_products", async () => {
    vi.spyOn(pool, "query").mockImplementation(async (sql) => {
      expect(sql).toContain("public.inventory_products");
      if (sql.includes("COUNT(*) AS total_items")) {
        return {
          rows: [
            {
              total_items: "1",
              total_categories: "1",
              total_catalog_value: "12500",
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: "inv-1",
            srNo: "101",
            itemName: "2-Door Hostel Wardrobe",
            dimension: "6x2 ft",
            price: 12500,
            category: "Wardrobes",
            created_date: "2026-11-28",
          },
        ],
      };
    });

    const res = await request(app).get("/api/reports?module=inventory&refresh=true");
    expect(res.status).toBe(200);
    expect(res.body.data.module).toBe("inventory");
    expect(res.body.data.isInProgress).toBe(false);
    expect(res.body.data.records[0].code).toBe("SKU-101");
    expect(res.body.data.records[0].name).toBe("2-Door Hostel Wardrobe");
    expect(res.body.data.records[0].amount).toBe(12500);
  });

  it("GET /api/reports?module=dispatch returns shipments using snake_case/coalesced dispatch columns", async () => {
    vi.spyOn(pool, "query").mockImplementation(async (sql) => {
      expect(sql).toContain("public.dispatches");
      if (sql.includes("COUNT(*) AS total_dispatches")) {
        return {
          rows: [
            {
              total_dispatches: "1",
              delivered_count: "1",
              in_transit_count: "0",
              pending_count: "0",
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: "1",
            dispatchNo: "DISP-001",
            customerName: "Shiv More",
            projectName: "SK",
            transporter: "SafeExpress",
            challanNo: "CH-88",
            vehicleNo: "MH12AB1234",
            status: "Delivered",
            dispatch_date: "2026-12-01",
            expected_date: "2026-12-03",
          },
        ],
      };
    });

    const res = await request(app).get("/api/reports?module=dispatch&refresh=true");
    expect(res.status).toBe(200);
    expect(res.body.data.module).toBe("dispatch");
    expect(res.body.data.isInProgress).toBe(false);
    expect(res.body.data.records[0].code).toBe("DISP-001");
    expect(res.body.data.records[0].name).toBe("Shiv More");
    expect(res.body.data.records[0].status).toBe("Delivered");
  });

  it("GET /api/reports?module=admin returns users, role counts, enabled modules, and support/audit counts", async () => {
    vi.spyOn(pool, "query").mockImplementation(async (sql) => {
      if (sql.includes("FROM public.users")) {
        return {
          rows: [
            {
              id: "usr-1",
              full_name: "Admin User",
              email: "admin@payaldecor.com",
              role: "Admin",
              department: "Management",
              is_active: true,
              created_date: "2026-11-01",
            },
            {
              id: "usr-2",
              full_name: "Disha",
              email: "disha@gmail.com",
              role: "Employee",
              department: "Operations",
              is_active: true,
              created_date: "2026-11-15",
            },
          ],
        };
      }
      if (sql.includes("FROM public.erp_modules")) {
        return { rows: [{ total_modules: "18", enabled_modules: "18" }] };
      }
      if (sql.includes("FROM public.support_tickets")) {
        return { rows: [{ cnt: "2" }] };
      }
      if (sql.includes("FROM public.audit_logs")) {
        return { rows: [{ cnt: "5" }] };
      }
      return { rows: [] };
    });

    const data = await reportsModel.getAdminReport({});
    expect(data.module).toBe("admin");
    expect(data.isInProgress).toBe(false);
    expect(data.kpis[0].value).toBe(2);
    expect(data.kpis[2].value).toBe("18/18");
    expect(data.kpis[3].value).toBe(2);
    expect(data.records).toHaveLength(2);
    expect(data.records[0].category).toBe("Admin");
  });
});
