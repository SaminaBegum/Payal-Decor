const pool = require("../config/db");
const crypto = require("crypto");

/**
 * Fetch all CRM leads with optional search and filters
 */
const getAllLeads = async (filters = {}) => {
  const {
    search,
    locality,
    source,
    status,
    limit,
    offset,
    sortBy = "createdAt",
    sortOrder = "DESC",
  } = filters;

  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const idx = params.length;
    conditions.push(`(
      LOWER("businessName") LIKE $${idx} OR
      LOWER("source") LIKE $${idx} OR
      LOWER("locality") LIKE $${idx} OR
      LOWER("category") LIKE $${idx} OR
      LOWER("address") LIKE $${idx} OR
      LOWER("primaryPhone") LIKE $${idx} OR
      LOWER("secondaryEmail") LIKE $${idx} OR
      LOWER(COALESCE("notes", '')) LIKE $${idx}
    )`);
  }

  if (locality && locality !== "All") {
    params.push(locality.trim());
    conditions.push(`"locality" = $${params.length}`);
  }

  if (source && source !== "All") {
    params.push(source.trim());
    conditions.push(`"source" = $${params.length}`);
  }

  if (status && status !== "All") {
    params.push(status.trim());
    conditions.push(`"status" = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  // Validate sort column to avoid SQL injection
  const allowedSortCols = [
    "id",
    "source",
    "businessName",
    "category",
    "primaryPhone",
    "locality",
    "status",
    "leadStatus",
    "requirements",
    "createdAt",
    "updatedAt",
  ];
  const safeSortCol = allowedSortCols.includes(sortBy) ? `"${sortBy}"` : `"createdAt"`;
  const safeSortOrder = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

  let paginationClause = "";
  if (limit && Number(limit) > 0) {
    params.push(Number(limit));
    paginationClause += ` LIMIT $${params.length}`;
  }
  if (offset && Number(offset) >= 0) {
    params.push(Number(offset));
    paginationClause += ` OFFSET $${params.length}`;
  }

  const query = `
    SELECT
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      COALESCE("leadStatus", status, 'New') AS "leadStatus",
      COALESCE(requirements, '') AS requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
    FROM public.crm
    ${whereClause}
    ORDER BY ${safeSortCol} ${safeSortOrder}
    ${paginationClause}
  `;

  const result = await pool.query(query, params);
  return result.rows;
};

/**
 * Get single lead by ID
 */
const getLeadById = async (id) => {
  const query = `
    SELECT
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      COALESCE("leadStatus", status, 'New') AS "leadStatus",
      COALESCE(requirements, '') AS requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
    FROM public.crm
    WHERE id = $1
    LIMIT 1
  `;
  const result = await pool.query(query, [id]);
  return result.rows[0] || null;
};

/**
 * Find lead by business name
 */
const findLeadByBusinessName = async (businessName) => {
  if (!businessName) return null;
  const query = `
    SELECT
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      COALESCE("leadStatus", status, 'New') AS "leadStatus",
      COALESCE(requirements, '') AS requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
    FROM public.crm
    WHERE LOWER(TRIM("businessName")) = LOWER(TRIM($1))
    LIMIT 1
  `;
  const result = await pool.query(query, [businessName]);
  return result.rows[0] || null;
};

/**
 * Create a new lead in crm table
 */
const createLead = async (leadData) => {
  const {
    id = `crm-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
    source = "Meta",
    businessName = null,
    category = null,
    primaryPhone = null,
    secondaryEmail = null,
    website = null,
    address = null,
    locality = null,
    mapsUrl = null,
    sourceNote = null,
    sourceUrl = null,
    status = "New",
    leadStatus = null,
    requirements = null,
    notes = null,
    lastEmailedAt = null,
  } = leadData;

  const resolvedStatus = status || leadStatus || "New";

  const query = `
    INSERT INTO public.crm (
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      "leadStatus",
      requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    RETURNING
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      "leadStatus",
      requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
  `;

  const values = [
    id,
    source || "Meta",
    businessName ? businessName.trim() : null,
    category ? category.trim() : null,
    primaryPhone ? primaryPhone.trim() : null,
    secondaryEmail ? secondaryEmail.trim() : null,
    website ? website.trim() : null,
    address ? address.trim() : null,
    locality ? locality.trim() : null,
    mapsUrl ? mapsUrl.trim() : null,
    sourceNote ? sourceNote.trim() : null,
    sourceUrl ? sourceUrl.trim() : null,
    resolvedStatus,
    resolvedStatus,
    requirements ? requirements.trim() : null,
    notes ? notes.trim() : null,
    lastEmailedAt,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

/**
 * Update an existing lead in crm table (with automatic upsert fallback)
 */
const updateLead = async (id, leadData) => {
  let existing = await getLeadById(id);
  if (!existing && leadData.businessName) {
    existing = await findLeadByBusinessName(leadData.businessName);
  }

  if (!existing) {
    return await createLead({ ...leadData, id: id || `crm-${Date.now()}` });
  }

  const updatedSource = leadData.source !== undefined ? leadData.source : existing.source;
  const updatedBusinessName = leadData.businessName !== undefined ? leadData.businessName : existing.businessName;
  const updatedCategory = leadData.category !== undefined ? leadData.category : existing.category;
  const updatedPrimaryPhone = leadData.primaryPhone !== undefined ? leadData.primaryPhone : existing.primaryPhone;
  const updatedSecondaryEmail = leadData.secondaryEmail !== undefined ? leadData.secondaryEmail : existing.secondaryEmail;
  const updatedWebsite = leadData.website !== undefined ? leadData.website : existing.website;
  const updatedAddress = leadData.address !== undefined ? leadData.address : existing.address;
  const updatedLocality = leadData.locality !== undefined ? leadData.locality : existing.locality;
  const updatedMapsUrl = leadData.mapsUrl !== undefined ? leadData.mapsUrl : existing.mapsUrl;
  const updatedSourceNote = leadData.sourceNote !== undefined ? leadData.sourceNote : existing.sourceNote;
  const updatedSourceUrl = leadData.sourceUrl !== undefined ? leadData.sourceUrl : existing.sourceUrl;
  const updatedStatus = leadData.status !== undefined ? leadData.status : (leadData.leadStatus !== undefined ? leadData.leadStatus : existing.status);
  const updatedLeadStatus = leadData.leadStatus !== undefined ? leadData.leadStatus : updatedStatus;
  const updatedRequirements = leadData.requirements !== undefined ? leadData.requirements : (existing.requirements || null);
  const updatedNotes = leadData.notes !== undefined ? leadData.notes : existing.notes;
  const updatedLastEmailedAt = leadData.lastEmailedAt !== undefined ? leadData.lastEmailedAt : existing.lastEmailedAt;

  const query = `
    UPDATE public.crm
    SET
      source = $1,
      "businessName" = $2,
      category = $3,
      "primaryPhone" = $4,
      "secondaryEmail" = $5,
      website = $6,
      address = $7,
      locality = $8,
      "mapsUrl" = $9,
      "sourceNote" = $10,
      "sourceUrl" = $11,
      status = $12,
      "leadStatus" = $13,
      requirements = $14,
      notes = $15,
      "lastEmailedAt" = $16,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE id = $17
    RETURNING
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      "leadStatus",
      requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
  `;

  const values = [
    updatedSource,
    updatedBusinessName ? updatedBusinessName.trim() : null,
    updatedCategory ? updatedCategory.trim() : null,
    updatedPrimaryPhone ? updatedPrimaryPhone.trim() : null,
    updatedSecondaryEmail ? updatedSecondaryEmail.trim() : null,
    updatedWebsite ? updatedWebsite.trim() : null,
    updatedAddress ? updatedAddress.trim() : null,
    updatedLocality ? updatedLocality.trim() : null,
    updatedMapsUrl ? updatedMapsUrl.trim() : null,
    updatedSourceNote ? updatedSourceNote.trim() : null,
    updatedSourceUrl ? updatedSourceUrl.trim() : null,
    updatedStatus,
    updatedLeadStatus,
    updatedRequirements ? updatedRequirements.trim() : null,
    updatedNotes ? updatedNotes.trim() : null,
    updatedLastEmailedAt,
    existing.id,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

/**
 * Update only the lead status in crm table
 */
const updateLeadStatus = async (id, statusValue) => {
  const cleanStatus = String(statusValue || "New").trim() || "New";
  const query = `
    UPDATE public.crm
    SET
      status = $1,
      "leadStatus" = $2,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE id = $3
    RETURNING
      id,
      source,
      "businessName",
      category,
      "primaryPhone",
      "secondaryEmail",
      website,
      address,
      locality,
      "mapsUrl",
      "sourceNote",
      "sourceUrl",
      status,
      "leadStatus",
      requirements,
      notes,
      "lastEmailedAt",
      "createdAt",
      "updatedAt"
  `;

  const result = await pool.query(query, [cleanStatus, cleanStatus, id]);
  return result.rows[0] || null;
};

/**
 * Delete a lead from crm table
 */
const deleteLead = async (id) => {
  let query = `
    DELETE FROM public.crm
    WHERE id = $1
    RETURNING id, "businessName"
  `;
  let result = await pool.query(query, [id]);

  if (result.rows.length === 0) {
    query = `
      DELETE FROM public.crm
      WHERE LOWER(TRIM("businessName")) = LOWER(TRIM($1))
      RETURNING id, "businessName"
    `;
    result = await pool.query(query, [id]);
  }

  return result.rows[0] || null;
};

const isCorruptedString = (str) => {
  if (!str || typeof str !== "string") return false;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if ((code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 65533) {
      return true;
    }
  }
  return false;
};

/**
 * Bulk sync leads into crm table (upsert)
 */
const syncLeads = async (leadsArray = []) => {
  if (!Array.isArray(leadsArray) || leadsArray.length === 0) {
    return { count: 0, synced: [] };
  }

  const synced = [];

  for (const lead of leadsArray) {
    const id = lead.id || `crm-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const source = lead.source || "Meta";
    const businessName = lead.businessName ? lead.businessName.trim() : null;

    if (isCorruptedString(businessName)) {
      continue;
    }
    const category = lead.category ? lead.category.trim() : null;
    const primaryPhone = lead.primaryPhone ? lead.primaryPhone.trim() : null;
    const secondaryEmail = lead.secondaryEmail ? lead.secondaryEmail.trim() : null;
    const website = lead.website ? lead.website.trim() : null;
    const address = lead.address ? lead.address.trim() : null;
    const locality = lead.locality ? lead.locality.trim() : null;
    const mapsUrl = lead.mapsUrl ? lead.mapsUrl.trim() : null;
    const sourceNote = lead.sourceNote ? lead.sourceNote.trim() : null;
    const sourceUrl = lead.sourceUrl ? lead.sourceUrl.trim() : null;
    const status = lead.status || lead.leadStatus || "New";
    const leadStatus = lead.leadStatus || status;
    const requirements = lead.requirements ? lead.requirements.trim() : null;
    const notes = lead.notes ? lead.notes.trim() : null;
    const lastEmailedAt = lead.lastEmailedAt || null;

    const query = `
      INSERT INTO public.crm (
        id,
        source,
        "businessName",
        category,
        "primaryPhone",
        "secondaryEmail",
        website,
        address,
        locality,
        "mapsUrl",
        "sourceNote",
        "sourceUrl",
        status,
        "leadStatus",
        requirements,
        notes,
        "lastEmailedAt",
        "createdAt",
        "updatedAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        source = EXCLUDED.source,
        "businessName" = EXCLUDED."businessName",
        category = EXCLUDED.category,
        "primaryPhone" = EXCLUDED."primaryPhone",
        "secondaryEmail" = EXCLUDED."secondaryEmail",
        website = EXCLUDED.website,
        address = EXCLUDED.address,
        locality = EXCLUDED.locality,
        "mapsUrl" = EXCLUDED."mapsUrl",
        "sourceNote" = EXCLUDED."sourceNote",
        "sourceUrl" = EXCLUDED."sourceUrl",
        status = EXCLUDED.status,
        "leadStatus" = EXCLUDED."leadStatus",
        requirements = COALESCE(EXCLUDED.requirements, public.crm.requirements),
        notes = EXCLUDED.notes,
        "lastEmailedAt" = COALESCE(EXCLUDED."lastEmailedAt", public.crm."lastEmailedAt"),
        "updatedAt" = CURRENT_TIMESTAMP
      RETURNING id, "businessName", status, "leadStatus", requirements
    `;

    const values = [
      id,
      source,
      businessName,
      category,
      primaryPhone,
      secondaryEmail,
      website,
      address,
      locality,
      mapsUrl,
      sourceNote,
      sourceUrl,
      status,
      leadStatus,
      requirements,
      notes,
      lastEmailedAt,
    ];

    try {
      const res = await pool.query(query, values);
      if (res.rows[0]) synced.push(res.rows[0]);
    } catch (err) {
      console.error("Failed to sync lead %s:", id, err.message);
    }
  }

  return {
    count: synced.length,
    synced,
  };
};

const getCustomers = async () => {
  const result = await pool.query(`
    SELECT
      id,
      name,
      company,
      email,
      phone,
      address,
      gstin,
      state,
      status
    FROM public.customers
    ORDER BY LOWER(COALESCE(name, company, '')) ASC, id ASC
  `);
  return result.rows;
};

module.exports = {
  getAllLeads,
  getLeadById,
  findLeadByBusinessName,
  createLead,
  updateLead,
  updateLeadStatus,
  deleteLead,
  syncLeads,
  getCustomers,
};
