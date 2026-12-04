const pool = require("../config/db");

// Helpers for safe identifiers, numeric casting, and timestamp parsing
const q = (id) => `"${String(id).replace(/"/g, '""')}"`;
const tbl = (name) => `public.${q(name)}`;

// Parses numbers safely even if text fields contain commas or whitespace.
const num = (col) => `
  COALESCE(
    CASE
      WHEN REPLACE(TRIM(COALESCE(${q(col)}::text, '')), ',', '') ~ '^-?[0-9]+(\\.[0-9]+)?$'
      THEN REPLACE(TRIM(${q(col)}::text), ',', '')::numeric
    END,
    0
  )
`;

// Parses ISO dates, DD/MM/YYYY strings, or native timestamps without crashing.
const dt = (primaryCol, fallbackCol = null) => {
  const isoExpr = `
    CASE
      WHEN NULLIF(TRIM(COALESCE(${q(primaryCol)}::text, '')), '') ~ '^\\d{4}-\\d{2}-\\d{2}'
        THEN SUBSTRING(TRIM(${q(primaryCol)}::text) FROM 1 FOR 10)::timestamp
      WHEN NULLIF(TRIM(COALESCE(${q(primaryCol)}::text, '')), '') ~ '^\\d{2}[-/]\\d{2}[-/]\\d{4}$'
        THEN to_timestamp(REPLACE(TRIM(${q(primaryCol)}::text), '/', '-'), 'DD-MM-YYYY')
    END
  `;
  if (!fallbackCol || fallbackCol === primaryCol) return isoExpr;
  const fallbackExpr = `
    CASE
      WHEN NULLIF(TRIM(COALESCE(${q(fallbackCol)}::text, '')), '') ~ '^\\d{4}-\\d{2}-\\d{2}'
        THEN SUBSTRING(TRIM(${q(fallbackCol)}::text) FROM 1 FOR 10)::timestamp
    END
  `;
  return `COALESCE(${isoExpr}, ${fallbackExpr})`;
};

async function tableExists(name) {
  const r = await pool.query(`SELECT to_regclass($1) AS t`, [`public.${q(name)}`]);
  return Boolean(r.rows[0]?.t);
}

async function getTableColumns(tableName) {
  const r = await pool.query(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1`,
    [tableName]
  );
  return new Set((r.rows || []).map((row) => row.column_name));
}

function pickCol(cols, candidates) {
  for (const c of candidates) {
    if (cols.has(c)) return c;
  }
  return null;
}

async function resolveTable(candidates, fieldMap) {
  for (const table of candidates) {
    if (!(await tableExists(table))) continue;
    const cols = await getTableColumns(table);
    const resolved = { table };
    for (const [key, list] of Object.entries(fieldMap)) {
      // Fallback to first candidate only if information_schema returned empty (e.g., mocked query)
      resolved[key] = cols.size > 0 ? pickCol(cols, list) : list[0];
    }
    return resolved;
  }
  return null;
}

async function safe(label, fn, fallback) {
  try {
    return await fn();
  } catch (error) {
    console.error(`Dashboard section "${label}" failed:`, error.message);
    return fallback;
  }
}

const pct = (cur, prev) =>
  prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null;

// Current month vs previous month, for a count or a SUM.
async function periodStats(cfg, valueCol) {
  if (!cfg) return null;
  const agg = valueCol ? `SUM(${num(valueCol)})` : `COUNT(*)`;
  const dateCol = cfg.date || cfg.createdAt;
  if (!dateCol) {
    const r = await pool.query(
      `SELECT COALESCE(${agg}, 0) AS total FROM ${tbl(cfg.table)}`
    );
    const total = Number(r.rows[0]?.total || 0);
    return { cur: 0, prev: 0, total };
  }
  const d = dt(dateCol, cfg.createdAt);
  const r = await pool.query(`
    SELECT
      COALESCE(${agg} FILTER (WHERE ${d} >= date_trunc('month', NOW())), 0) AS cur,
      COALESCE(${agg} FILTER (WHERE ${d} >= date_trunc('month', NOW()) - interval '1 month'
                              AND ${d} <  date_trunc('month', NOW())), 0) AS prev,
      COALESCE(${agg}, 0) AS total
    FROM ${tbl(cfg.table)}
  `);
  const row = r.rows[0] || {};
  return {
    cur: Number(row.cur || 0),
    prev: Number(row.prev || 0),
    total: Number(row.total || 0),
  };
}

function mapCategoryRows(rows, totalField = "amount") {
  const normalized = rows
    .map((x) => ({
      name: String(x.name || "Other").trim() || "Other",
      amount: Number(x[totalField] || 0),
      count: Number(x.cnt || 0),
    }))
    .filter((x) => x.amount > 0 || x.count > 0);

  if (normalized.length === 0) return [];
  const totalAmount = normalized.reduce((s, x) => s + x.amount, 0);
  const totalCount = normalized.reduce((s, x) => s + x.count, 0);

  return normalized.map((x) => ({
    name: x.name,
    amount: Math.round(x.amount * 100) / 100,
    value:
      totalAmount > 0
        ? Math.round((x.amount / totalAmount) * 1000) / 10
        : totalCount > 0
          ? Math.round((x.count / totalCount) * 1000) / 10
          : 0,
  }));
}

/* ------------------------------ handler ---------------------------- */
async function getDashboardSummary(req, res) {
  try {
    const [invoicesCfg, projectsCfg, quotationsCfg, crmCfg, leadEnquiryCfg, inventoryCfg, productsCfg, poItemsCfg, salesOrdersCfg] =
      await Promise.all([
        resolveTable(["invoices", "Invoice"], {
          date: ["invoiceDate", "invoice_date", "createdAt", "created_at"],
          createdAt: ["createdAt", "created_at", "invoiceDate", "invoice_date"],
          amount: ["grandTotal", "grand_total", "totalAmount", "total_amount"],
          balance: ["balance"],
          number: ["invoiceNo", "invoice_no"],
          customer: ["billToName", "bill_to_name", "customerName", "customer_name"],
          due: ["dueDate", "due_date", "invoiceDate", "invoice_date", "createdAt", "created_at"],
          items: ["items"],
        }),
        resolveTable(["projects"], {
          id: ["id"],
          date: ["createdAt", "created_at", "target_date", "targetDate"],
          createdAt: ["createdAt", "created_at"],
          name: ["name"],
          customer: ["customer_name", "customerName"],
          status: ["status"],
          progress: ["progress"],
          value: ["value"],
        }),
        resolveTable(["quotations"], {
          date: ["createdAt", "quotationDate", "created_at", "quotation_date"],
          createdAt: ["createdAt", "created_at"],
          amount: ["grandTotal", "grand_total"],
          number: ["quotationNo", "quotation_no"],
          customer: ["customerName", "customer_name"],
        }),
        resolveTable(["crm"], {
          id: ["id"],
          date: ["createdAt", "created_at"],
          createdAt: ["createdAt", "created_at"],
          customer: ["businessName", "business_name"],
          requirement: ["requirements", "category"],
          category: ["category"],
        }),
        resolveTable(["LeadEnquiry"], {
          id: ["id"],
          date: ["createdAt", "created_at"],
          createdAt: ["createdAt", "created_at"],
          customer: ["name", "customerName"],
          requirement: ["source", "requirement"],
        }),
        resolveTable(["inventory_products"], {
          itemName: ["itemName", "item_name", "name"],
          category: ["category"],
          price: ["price"],
        }),
        resolveTable(["products"], {
          name: ["name"],
          category: ["category"],
          price: ["price"],
        }),
        resolveTable(["purchase_order_items"], {
          category: ["category"],
          amount: ["total_amount", "totalAmount"],
        }),
        resolveTable(["sales_orders"], {
          id: ["id"],
          date: ["orderDate", "createdAt", "created_at"],
          createdAt: ["createdAt", "created_at"],
          number: ["orderNo", "order_no"],
          customer: ["customerName", "customer_name"],
          amount: ["totalAmount", "total_amount"],
        }),
      ]);

    const leadsCfg = crmCfg || leadEnquiryCfg;

    // ---- KPI cards (6 balanced real metrics) ----
    const kpis = [];

    const invSales = await safe(
      "kpi sales",
      () => (invoicesCfg?.amount ? periodStats(invoicesCfg, invoicesCfg.amount) : null),
      null
    );
    if (invSales) {
      kpis.push({
        key: "sales",
        label: "Total Sales",
        kind: "money",
        value: invSales.total,
        delta: pct(invSales.cur, invSales.prev),
        compare: "vs last month",
      });
    }

    const proj = await safe("kpi projects", () => periodStats(projectsCfg, null), null);
    if (proj) {
      kpis.push({
        key: "projects",
        label: "Total Projects",
        kind: "count",
        value: proj.total,
        delta: pct(proj.cur, proj.prev),
        compare: "vs last month",
      });
    }

    const quo = await safe("kpi quotations", () => periodStats(quotationsCfg, null), null);
    if (quo) {
      kpis.push({
        key: "quotations",
        label: "Total Quotations",
        kind: "count",
        value: quo.total,
        delta: pct(quo.cur, quo.prev),
        compare: "vs last month",
      });
    }

    const invCount = await safe("kpi invoices", () => periodStats(invoicesCfg, null), null);
    if (invCount) {
      kpis.push({
        key: "invoices",
        label: "Total Invoices",
        kind: "count",
        value: invCount.total,
        delta: pct(invCount.cur, invCount.prev),
        compare: "vs last month",
      });
    }

    const outstandingTotal = await safe(
      "kpi outstanding",
      async () => {
        if (!invoicesCfg?.balance) return null;
        const r = await pool.query(
          `SELECT COALESCE(SUM(${num(invoicesCfg.balance)}), 0) AS t FROM ${tbl(invoicesCfg.table)}`
        );
        return Number(r.rows[0]?.t || 0);
      },
      null
    );
    if (outstandingTotal !== null) {
      kpis.push({
        key: "outstanding",
        label: "Outstanding",
        kind: "money",
        value: outstandingTotal,
        delta: null,
        compare: "unpaid invoices",
      });
    }

    const crmLeads = await safe("kpi leads", () => periodStats(leadsCfg, null), null);
    if (crmLeads) {
      kpis.push({
        key: "leads",
        label: "CRM Leads",
        kind: "count",
        value: crmLeads.total,
        delta: pct(crmLeads.cur, crmLeads.prev),
        compare: "vs last month",
      });
    }

    // ---- Sales trend: last 6 months, in Lakhs ----
    const salesTrend = await safe(
      "sales trend",
      async () => {
        if (!invoicesCfg?.amount) return [];
        const dateCol = invoicesCfg.date || invoicesCfg.createdAt;
        if (!dateCol) return [];
        const d = dt(dateCol, invoicesCfg.createdAt);
        const r = await pool.query(`
          SELECT to_char(date_trunc('month', ${d}), 'YYYY-MM') AS ym,
                 SUM(${num(invoicesCfg.amount)}) AS total
          FROM ${tbl(invoicesCfg.table)}
          WHERE ${d} >= date_trunc('month', NOW()) - interval '5 months'
          GROUP BY ym
        `);
        const byMonth = new Map(r.rows.map((x) => [x.ym, Number(x.total || 0)]));
        const out = [];
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
          const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
          out.push({
            month: m.toLocaleString("en-US", { month: "short" }),
            sales: Math.round(((byMonth.get(key) || 0) / 100000) * 100) / 100,
          });
        }
        return out;
      },
      []
    );

    // ---- Category breakdown from real DB data ----
    const salesByCategoryResult = await safe(
      "sales by category",
      async () => {
        // 1. Invoiced items matched against product categories (or inline category property)
        const catLookupTable = inventoryCfg || productsCfg;
        const catLookupNameCol = inventoryCfg?.itemName || productsCfg?.name;
        const catLookupCatCol = inventoryCfg?.category || productsCfg?.category;

        if (invoicesCfg?.items) {
          const itemsSql = catLookupTable && catLookupNameCol && catLookupCatCol
            ? `
              WITH line_items AS (
                SELECT
                  COALESCE(NULLIF(TRIM(elem->>'category'), ''), '') AS direct_cat,
                  LOWER(TRIM(COALESCE(elem->>'name', elem->>'description', ''))) AS item_key,
                  CASE
                    WHEN REPLACE(TRIM(COALESCE(elem->>'amount', elem->>'total', '')), ',', '') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                      THEN REPLACE(TRIM(COALESCE(elem->>'amount', elem->>'total')), ',', '')::numeric
                    ELSE
                      COALESCE(NULLIF(REPLACE(TRIM(COALESCE(elem->>'qty', elem->>'quantity', '0')), ',', ''), '')::numeric, 0) *
                      COALESCE(NULLIF(REPLACE(TRIM(COALESCE(elem->>'rate', elem->>'price', '0')), ',', ''), '')::numeric, 0)
                  END AS line_amt
                FROM ${tbl(invoicesCfg.table)} inv,
                LATERAL jsonb_array_elements(
                  CASE WHEN jsonb_typeof(inv.${q(invoicesCfg.items)}) = 'array' THEN inv.${q(invoicesCfg.items)} ELSE '[]'::jsonb END
                ) AS elem
              )
              SELECT
                COALESCE(NULLIF(li.direct_cat, ''), NULLIF(TRIM(p.${q(catLookupCatCol)}), ''), 'Other') AS name,
                SUM(li.line_amt) AS amount,
                COUNT(*) AS cnt
              FROM line_items li
              LEFT JOIN ${tbl(catLookupTable.table)} p
                ON LOWER(TRIM(COALESCE(p.${q(catLookupNameCol)}::text, ''))) = li.item_key
              WHERE li.line_amt > 0 AND (li.direct_cat <> '' OR NULLIF(TRIM(p.${q(catLookupCatCol)}), '') IS NOT NULL)
              GROUP BY 1
              ORDER BY amount DESC
              LIMIT 6
            `
            : `
              SELECT
                NULLIF(TRIM(elem->>'category'), '') AS name,
                SUM(
                  CASE
                    WHEN REPLACE(TRIM(COALESCE(elem->>'amount', elem->>'total', '')), ',', '') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                      THEN REPLACE(TRIM(COALESCE(elem->>'amount', elem->>'total')), ',', '')::numeric
                    ELSE 0
                  END
                ) AS amount,
                COUNT(*) AS cnt
              FROM ${tbl(invoicesCfg.table)} inv,
              LATERAL jsonb_array_elements(
                CASE WHEN jsonb_typeof(inv.${q(invoicesCfg.items)}) = 'array' THEN inv.${q(invoicesCfg.items)} ELSE '[]'::jsonb END
              ) AS elem
              WHERE NULLIF(TRIM(elem->>'category'), '') IS NOT NULL
              GROUP BY 1
              ORDER BY amount DESC
              LIMIT 6
            `;
          const matchedRes = await pool.query(itemsSql);
          const mapped = mapCategoryRows(matchedRes.rows);
          if (mapped.length > 0) {
            return { items: mapped, source: "Revenue share across product categories" };
          }
        }

        // 2. Inventory catalog value breakdown (real inventory_products data)
        if (inventoryCfg?.category) {
          const priceExpr = inventoryCfg.price ? `SUM(${num(inventoryCfg.price)})` : `0`;
          const invCatRes = await pool.query(`
            SELECT
              COALESCE(NULLIF(TRIM(${q(inventoryCfg.category)}), ''), 'Uncategorised') AS name,
              ${priceExpr} AS amount,
              COUNT(*) AS cnt
            FROM ${tbl(inventoryCfg.table)}
            GROUP BY 1
            ORDER BY amount DESC, cnt DESC
            LIMIT 6
          `);
          const mapped = mapCategoryRows(invCatRes.rows);
          if (mapped.length > 0) {
            return { items: mapped, source: "Catalog value across inventory categories" };
          }
        }

        // 3. Products master or Purchase order items fallback
        if (poItemsCfg?.category && poItemsCfg?.amount) {
          const poRes = await pool.query(`
            SELECT
              COALESCE(NULLIF(TRIM(${q(poItemsCfg.category)}), ''), 'General') AS name,
              SUM(${num(poItemsCfg.amount)}) AS amount,
              COUNT(*) AS cnt
            FROM ${tbl(poItemsCfg.table)}
            GROUP BY 1
            ORDER BY amount DESC
            LIMIT 6
          `);
          const mapped = mapCategoryRows(poRes.rows);
          if (mapped.length > 0) {
            return { items: mapped, source: "Spend share across procurement categories" };
          }
        }

        if (productsCfg?.category) {
          const prodRes = await pool.query(`
            SELECT
              COALESCE(NULLIF(TRIM(${q(productsCfg.category)}), ''), 'General') AS name,
              ${productsCfg.price ? `SUM(${num(productsCfg.price)})` : "0"} AS amount,
              COUNT(*) AS cnt
            FROM ${tbl(productsCfg.table)}
            GROUP BY 1
            ORDER BY amount DESC, cnt DESC
            LIMIT 6
          `);
          const mapped = mapCategoryRows(prodRes.rows);
          if (mapped.length > 0) {
            return { items: mapped, source: "Catalog value across product categories" };
          }
        }

        return { items: [], source: "Revenue share across product categories" };
      },
      { items: [], source: "Revenue share across product categories" }
    );

    // ---- Top projects ----
    const topProjects = await safe(
      "top projects",
      async () => {
        const p = projectsCfg;
        if (!p || !p.name || !p.value) return [];
        const idCol = p.id ? `${q(p.id)} AS id,` : "";
        const custCol = p.customer ? `${q(p.customer)} AS customer,` : `'' AS customer,`;
        const statusCol = p.status ? `${q(p.status)}::text AS status,` : `'In Progress' AS status,`;
        const progCol = p.progress ? `COALESCE(${q(p.progress)}, 0) AS progress,` : `0 AS progress,`;
        const r = await pool.query(`
          SELECT ${idCol} ${q(p.name)} AS name, ${custCol} ${statusCol} ${progCol}
                 ${num(p.value)} AS value
          FROM ${tbl(p.table)}
          ORDER BY ${num(p.value)} DESC NULLS LAST
          LIMIT 5
        `);
        return r.rows.map((x) => ({
          id: x.id,
          name: x.name,
          customer: x.customer || "—",
          status:
            x.status === "Completed"
              ? "Completed"
              : x.status === "Pending"
                ? "Pending"
                : x.status === "OnHold" || x.status === "On Hold"
                  ? "On Hold"
                  : "In Progress",
          progress: Math.min(100, Math.max(0, Number(x.progress || 0))),
          value: Number(x.value || 0),
        }));
      },
      []
    );

    // ---- Inventory summary: product count per category ----
    const inventorySummary = await safe(
      "inventory",
      async () => {
        const p = inventoryCfg || productsCfg;
        if (!p?.category) return [];
        const r = await pool.query(`
          SELECT COALESCE(NULLIF(TRIM(${q(p.category)}), ''), 'Uncategorised') AS item,
                 COUNT(*) AS cnt
          FROM ${tbl(p.table)}
          GROUP BY 1
          ORDER BY cnt DESC, item ASC
          LIMIT 6
        `);
        return r.rows.map((x) => ({
          item: x.item,
          qty: `${Number(x.cnt)} ${Number(x.cnt) === 1 ? "item" : "items"}`,
          status: null,
        }));
      },
      []
    );

    // ---- Outstanding invoices: oldest unpaid first ----
    const outstandingInvoices = await safe(
      "outstanding invoices",
      async () => {
        const i = invoicesCfg;
        if (!i || !i.number || !i.balance) return [];
        const dueCol = i.due || i.date || i.createdAt;
        const custExpr = i.customer ? `${q(i.customer)}` : `''`;
        const dueSelect = dueCol
          ? `to_char(${dt(dueCol, i.createdAt)}, 'YYYY-MM-DD') AS due`
          : `NULL::text AS due`;
        const orderBy = dueCol
          ? `ORDER BY ${dt(dueCol, i.createdAt)} ASC NULLS LAST`
          : `ORDER BY ${num(i.balance)} DESC`;
        const r = await pool.query(`
          SELECT ${q(i.number)} AS no, ${custExpr} AS customer,
                 ${dueSelect}, ${num(i.balance)} AS amount
          FROM ${tbl(i.table)}
          WHERE ${num(i.balance)} > 0
          ${orderBy}
          LIMIT 5
        `);
        return r.rows.map((x) => ({
          no: x.no,
          customer: x.customer || "—",
          due: x.due || null,
          amount: Number(x.amount || 0),
        }));
      },
      []
    );

    // ---- Recent activity: latest CRM leads, quotations, invoices, sales orders ----
    const activities = await safe(
      "activities",
      async () => {
        const items = [];

        if (leadsCfg?.customer && leadsCfg?.date) {
          await safe("activity leads", async () => {
            const reqExpr = leadsCfg.requirement ? `${q(leadsCfg.requirement)} AS detail,` : `'' AS detail,`;
            const idExpr = leadsCfg.id ? `${q(leadsCfg.id)} AS id,` : `ROW_NUMBER() OVER () AS id,`;
            const r = await pool.query(`
              SELECT ${idExpr} ${q(leadsCfg.customer)} AS customer, ${reqExpr}
                     ${q(leadsCfg.date)} AS at
              FROM ${tbl(leadsCfg.table)}
              WHERE ${q(leadsCfg.date)} IS NOT NULL
              ORDER BY ${q(leadsCfg.date)} DESC
              LIMIT 4
            `);
            r.rows.forEach((x, idx) =>
              items.push({
                id: `lead-${x.id ?? idx}`,
                kind: "quotation",
                title: "New lead enquiry",
                detail: [x.customer, x.detail].filter(Boolean).join(" - ") || "CRM Lead",
                at: x.at,
              })
            );
          }, null);
        }

        if (quotationsCfg?.number && quotationsCfg?.date) {
          await safe("activity quotations", async () => {
            const custExpr = quotationsCfg.customer ? `${q(quotationsCfg.customer)} AS customer,` : `'' AS customer,`;
            const r = await pool.query(`
              SELECT ${q(quotationsCfg.number)} AS no, ${custExpr}
                     ${q(quotationsCfg.date)} AS at
              FROM ${tbl(quotationsCfg.table)}
              WHERE ${q(quotationsCfg.date)} IS NOT NULL
              ORDER BY ${q(quotationsCfg.date)} DESC
              LIMIT 4
            `);
            r.rows.forEach((x, idx) =>
              items.push({
                id: `quo-${x.no}-${idx}`,
                kind: "quotation",
                title: "New Quotation created",
                detail: [x.no, x.customer].filter(Boolean).join(" - "),
                at: x.at,
              })
            );
          }, null);
        }

        if (invoicesCfg?.number && (invoicesCfg.createdAt || invoicesCfg.date)) {
          await safe("activity invoices", async () => {
            const invDateCol = invoicesCfg.createdAt || invoicesCfg.date;
            const custExpr = invoicesCfg.customer ? `${q(invoicesCfg.customer)} AS customer,` : `'' AS customer,`;
            const r = await pool.query(`
              SELECT ${q(invoicesCfg.number)} AS no, ${custExpr}
                     ${dt(invDateCol, invoicesCfg.createdAt)} AS at
              FROM ${tbl(invoicesCfg.table)}
              WHERE ${dt(invDateCol, invoicesCfg.createdAt)} IS NOT NULL
              ORDER BY 3 DESC
              LIMIT 3
            `);
            r.rows.forEach((x, idx) =>
              items.push({
                id: `inv-${x.no}-${idx}`,
                kind: "invoice",
                title: "Invoice generated",
                detail: [x.no, x.customer].filter(Boolean).join(" - "),
                at: x.at,
              })
            );
          }, null);
        }

        if (salesOrdersCfg?.number && salesOrdersCfg?.date) {
          await safe("activity orders", async () => {
            const custExpr = salesOrdersCfg.customer ? `${q(salesOrdersCfg.customer)} AS customer,` : `'' AS customer,`;
            const r = await pool.query(`
              SELECT ${q(salesOrdersCfg.number)} AS no, ${custExpr}
                     ${q(salesOrdersCfg.date)} AS at
              FROM ${tbl(salesOrdersCfg.table)}
              WHERE ${q(salesOrdersCfg.date)} IS NOT NULL
              ORDER BY ${q(salesOrdersCfg.date)} DESC
              LIMIT 3
            `);
            r.rows.forEach((x, idx) =>
              items.push({
                id: `so-${x.no}-${idx}`,
                kind: "production",
                title: "Sales order booked",
                detail: [x.no, x.customer].filter(Boolean).join(" - "),
                at: x.at,
              })
            );
          }, null);
        }

        return items
          .filter((x) => x.at && !isNaN(new Date(x.at).getTime()))
          .sort((a, b) => new Date(b.at) - new Date(a.at))
          .slice(0, 6);
      },
      []
    );

    return res.status(200).json({
      success: true,
      generatedAt: new Date().toISOString(),
      kpis,
      salesTrend,
      salesByCategory: salesByCategoryResult.items,
      salesByCategorySubtitle: salesByCategoryResult.source,
      topProjects,
      inventorySummary,
      outstandingInvoices,
      outstandingTotal: outstandingTotal ?? 0,
      activities,
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return res.status(500).json({ success: false, message: "Unable to load dashboard data." });
  }
}

module.exports = { getDashboardSummary };
