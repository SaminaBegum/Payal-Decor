process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-jwt-secret-key-for-testing-12345";

const request = require("supertest");
const app = require("../app");
const pool = require("../config/db");

describe("Invoicing, CRM Customers & Sales Orders Route Tests", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/invoices is mounted and returns invoices list", async () => {
    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          invoiceNo: "2026-27/048",
          invoiceDate: "2026-12-01",
          billToName: "Savli Lugare",
          grandTotal: 17110,
          balance: 0,
        },
      ],
    });

    const res = await request(app).get("/api/invoices");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
  });

  it("POST /api/invoices enforces mandatory ewayBill, billToAddress, billToContact, and shipTo", async () => {
    const base = {
      invoiceNo: "2026-27/049",
      invoiceDate: "2026-12-08",
      billToName: "Vijay Patil",
      items: [{ description: "Wardrobe", qty: 1, rate: 10000 }],
    };

    const missingEway = await request(app)
      .post("/api/invoices")
      .send({ ...base, billToAddress: "Pune", billToContact: "9876543210", shipTo: "Site A" });
    expect(missingEway.status).toBe(400);
    expect(missingEway.body.message).toContain("E-way Bill");

    const missingAddress = await request(app)
      .post("/api/invoices")
      .send({ ...base, ewayBill: "EWB123", billToContact: "9876543210", shipTo: "Site A" });
    expect(missingAddress.status).toBe(400);
    expect(missingAddress.body.message).toContain("Address");

    const missingContact = await request(app)
      .post("/api/invoices")
      .send({ ...base, ewayBill: "EWB123", billToAddress: "Pune", shipTo: "Site A" });
    expect(missingContact.status).toBe(400);
    expect(missingContact.body.message).toContain("Contact");

    const missingShipTo = await request(app)
      .post("/api/invoices")
      .send({ ...base, ewayBill: "EWB123", billToAddress: "Pune", billToContact: "9876543210" });
    expect(missingShipTo.status).toBe(400);
    expect(missingShipTo.body.message).toContain("Ship To");

    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [{ id: 2, invoiceNo: "2026-27/049" }],
    });

    const ok = await request(app)
      .post("/api/invoices")
      .send({
        ...base,
        ewayBill: "EWB123",
        billToAddress: "Pune",
        billToContact: "9876543210",
        shipTo: "Site A",
      });
    expect(ok.status).toBe(201);
    expect(ok.body.success).toBe(true);
  });

  it("GET /api/crm/customers returns customers list instead of routing to /:id", async () => {
    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [
        {
          id: "cust-1",
          name: "Vijay Patil",
          company: "Wipro",
          phone: "8765432190",
        },
      ],
    });

    const res = await request(app).get("/api/crm/customers");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.customers).toHaveLength(1);
    expect(res.body.customers[0].name).toBe("Vijay Patil");
  });

  it("GET /api/sales-orders and POST /api/sales-orders work cleanly", async () => {
    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [
        {
          id: "so-1",
          salesOrderNo: "SO-001",
          customerName: "Vijay Patil",
          projectName: "Baner Office",
          totalAmount: 15000,
        },
      ],
    });

    const listRes = await request(app).get("/api/sales-orders");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [{ id: "so-2", salesOrderNo: "SO-002" }],
    });

    const createRes = await request(app)
      .post("/api/sales-orders")
      .send({
        salesOrderNo: "SO-002",
        customerName: "Saniya Gadkari",
        projectName: "Kitchen",
        orderDate: "2026-12-08",
        totalAmount: 25000,
        items: [],
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
  });
});
