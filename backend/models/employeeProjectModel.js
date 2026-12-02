const { randomUUID } = require("crypto");
const pool = require("../config/db");

const ALLOWED_STATUSES = ["In Progress", "Pending", "On Hold", "Completed"];
const ALLOWED_STAGES = [
  "Site Visit",
  "Design & BOM",
  "Production",
  "Dispatch",
  "Installation",
  "Completed",
];
const ALLOWED_PRIORITIES = ["High", "Medium", "Low"];

const PROJECT_COLUMNS = `
  id,
  code,
  name,
  client_name AS "clientName",
  site_location AS "siteLocation",
  measured_area AS "measuredArea",
  employee_id AS "employeeId",
  user_id AS "userId",
  assigned_to_name AS "assignedToName",
  my_role AS "myRole",
  project_lead AS "projectLead",
  stage,
  status,
  priority,
  progress,
  to_char(start_date, 'YYYY-MM-DD') AS "startDate",
  to_char(target_date, 'YYYY-MM-DD') AS "targetDate",
  next_milestone AS "nextMilestone",
  summary,
  deliverables,
  updates,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

const SEED_PROJECTS = [
  {
    id: "prj-01",
    code: "PD-PRJ-204",
    name: "Saraswati Boys Hostel — Phase 2 Furnishing",
    clientName: "Saraswati Educational Trust",
    siteLocation: "Ambegaon BK, Pune",
    measuredArea: "4,800 sq. ft. (3 Floors)",
    assignedToName: "All",
    myRole: "Site Execution & Fitting Lead",
    projectLead: "Gaurav Sharma",
    stage: "Installation",
    status: "In Progress",
    priority: "High",
    progress: 78,
    startDate: "2026-11-05",
    targetDate: "2026-12-10",
    nextMilestone: "2nd Floor Wardrobe Hinges & Lock Fitting",
    summary:
      "Complete modular hostel furnishing across 24 student rooms including heavy-duty plywood bunk beds, dual study desks, and full-height wardrobes.",
    deliverables: [
      {
        id: "d-101",
        item: "6x3 Wooden Bunk Beds (18mm BWP Ply)",
        specs: "Teak Walnut Laminate, MS Ladder",
        quantity: "48 Units",
        done: true,
      },
      {
        id: "d-102",
        item: "2-Door Student Wardrobes (6x2 ft)",
        specs: "Lockable shutters, internal drawer",
        quantity: "96 Units",
        done: true,
      },
      {
        id: "d-103",
        item: "Twin Study Tables with Overhead Shelf",
        specs: "4x2 ft, matte frost edge band",
        quantity: "48 Units",
        done: false,
      },
    ],
    updates: [
      {
        id: "u-1",
        author: "Sairaj (Production)",
        timestamp: "Yesterday, 5:40 PM",
        note: "All 48 study table frames dispatched to Ambegaon site.",
      },
      {
        id: "u-2",
        author: "Gaurav (PM)",
        timestamp: "28 Nov, 11:15 AM",
        note: "Ground & 1st floor bunk bed installation signed off by warden.",
      },
    ],
  },
  {
    id: "prj-02",
    code: "PD-PRJ-209",
    name: "Jijau Girls Residency — Modular Room Setup",
    clientName: "Jijau Hospitality Pvt. Ltd.",
    siteLocation: "Karve Nagar, Pune",
    measuredArea: "3,400 sq. ft. (2 Wings)",
    assignedToName: "All",
    myRole: "Production & Quality Coordinator",
    projectLead: "Gaurav Sharma",
    stage: "Production",
    status: "In Progress",
    priority: "High",
    progress: 52,
    startDate: "2026-11-14",
    targetDate: "2026-12-18",
    nextMilestone: "CNC Edge-Banding & Hardware Packing",
    summary:
      "Custom ivory-and-oak student bedroom packages engineered for compact shared occupancy with hydraulic under-bed storage.",
    deliverables: [
      {
        id: "d-201",
        item: "Box Storage Single Beds (6x3 ft)",
        specs: "Ivory Suede Laminate, 18mm commercial ply",
        quantity: "60 Units",
        done: true,
      },
      {
        id: "d-202",
        item: "Mirror-Front Hostel Wardrobes",
        specs: "Soft-close hinges, key lock",
        quantity: "60 Units",
        done: false,
      },
      {
        id: "d-203",
        item: "Wall-Mounted Bookshelf Racks",
        specs: "3-tier open shelving",
        quantity: "30 Units",
        done: false,
      },
    ],
    updates: [
      {
        id: "u-201",
        author: "Production Floor",
        timestamp: "Today, 9:30 AM",
        note: "Carcass cutting completed for all 60 wardrobes; laminate pressing underway.",
      },
    ],
  },
  {
    id: "prj-03",
    code: "PD-PRJ-215",
    name: "Risen College — Faculty & Library Workstations",
    clientName: "Risen Institute of Management",
    siteLocation: "Wagholi, Pune",
    measuredArea: "2,650 sq. ft.",
    assignedToName: "All",
    myRole: "Design & BOM Verification",
    projectLead: "Saniya Deshmukh",
    stage: "Design & BOM",
    status: "In Progress",
    priority: "Medium",
    progress: 34,
    startDate: "2026-11-22",
    targetDate: "2026-12-28",
    nextMilestone: "Final BOM Sign-Off with Client Architect",
    summary:
      "Acoustic partition workstations, conference table, and high-capacity document storage cabinets for the administrative block.",
    deliverables: [
      {
        id: "d-301",
        item: "4-Seater Modular Workstation Clusters",
        specs: "Wire-management raceway, frosted glass divider",
        quantity: "12 Clusters",
        done: true,
      },
      {
        id: "d-302",
        item: "Full-Height File Storage Units",
        specs: "8x4 ft sliding shutter cabinets",
        quantity: "14 Units",
        done: false,
      },
    ],
    updates: [
      {
        id: "u-301",
        author: "Saniya (CAD)",
        timestamp: "29 Nov, 4:10 PM",
        note: "Updated 3D layout shared after Wagholi pillar beam re-measurement.",
      },
    ],
  },
  {
    id: "prj-04",
    code: "PD-PRJ-221",
    name: "Baner Co-Living Studio Pods — Block C",
    clientName: "UrbanNest Co-Living",
    siteLocation: "Lane No. 6, Baner, Pune",
    measuredArea: "5,100 sq. ft.",
    assignedToName: "All",
    myRole: "Site Measurement Executive",
    projectLead: "Gaurav Sharma",
    stage: "Site Visit",
    status: "Pending",
    priority: "Medium",
    progress: 15,
    startDate: "2026-12-02",
    targetDate: "2027-01-12",
    nextMilestone: "Laser Room-by-Room Civil Measurement",
    summary:
      "Pre-production site verification and civil readiness audit for 32 studio rooms featuring foldable study desks and kitchenettes.",
    deliverables: [
      {
        id: "d-401",
        item: "Room Measurement Sheet (32 Studios)",
        specs: "Electrical point & skirting clearance check",
        quantity: "32 Rooms",
        done: false,
      },
      {
        id: "d-402",
        item: "Compact Pantry Counter & Overhead Cabinets",
        specs: "Waterproof HDHMR board",
        quantity: "32 Sets",
        done: false,
      },
    ],
    updates: [
      {
        id: "u-401",
        author: "Site Desk",
        timestamp: "30 Nov, 1:00 PM",
        note: "Civil plastering completing Dec 1; site visit scheduled for Dec 2 morning.",
      },
    ],
  },
  {
    id: "prj-05",
    code: "PD-PRJ-192",
    name: "MVPM Baner Boys Hostel — Wing A",
    clientName: "MVPM Trust",
    siteLocation: "Baner Road, Pune",
    measuredArea: "3,900 sq. ft.",
    assignedToName: "All",
    myRole: "Installation & Handover Support",
    projectLead: "Sairaj Kulkarni",
    stage: "Completed",
    status: "Completed",
    priority: "Low",
    progress: 100,
    startDate: "2026-10-08",
    targetDate: "2026-11-20",
    nextMilestone: "Handover Signed Off",
    summary:
      "Delivered and installed 72 steel-reinforced wooden beds, lockers, and common dining hall benches ahead of schedule.",
    deliverables: [
      {
        id: "d-501",
        item: "6x3 Reinforced Student Beds",
        specs: "Walnut Matte Finish",
        quantity: "72 Units",
        done: true,
      },
      {
        id: "d-502",
        item: "4-Compartment Steel/Wood Lockers",
        specs: "Numbered nameplates included",
        quantity: "18 Units",
        done: true,
      },
    ],
    updates: [
      {
        id: "u-501",
        author: "Sairaj Kulkarni",
        timestamp: "20 Nov, 6:00 PM",
        note: "Client completion certificate uploaded; zero snag items remaining.",
      },
    ],
  },
  {
    id: "prj-06",
    code: "PD-PRJ-218",
    name: "Hostilo PG Hinjewadi — Phase 1 Dispatch",
    clientName: "Hostilo Accommodations",
    siteLocation: "Hinjewadi Phase 2, Pune",
    measuredArea: "4,200 sq. ft.",
    assignedToName: "All",
    myRole: "Dispatch & Unloading Coordinator",
    projectLead: "Gaurav Sharma",
    stage: "Dispatch",
    status: "On Hold",
    priority: "High",
    progress: 65,
    startDate: "2026-11-10",
    targetDate: "2026-12-15",
    nextMilestone: "Awaiting Lift Access Clearance from Builder",
    summary:
      "Flat-pack panels and hardware kits packed at workshop; temporarily awaiting service elevator readiness on floors 4 and 5.",
    deliverables: [
      {
        id: "d-601",
        item: "Twin Sharing Wardrobes (6.5x2 ft)",
        specs: "Flat-packed with cam-lock hardware",
        quantity: "80 Units",
        done: true,
      },
      {
        id: "d-602",
        item: "Bedside Pedestal Drawers",
        specs: "Rolling castors, 2-drawer",
        quantity: "80 Units",
        done: true,
      },
    ],
    updates: [
      {
        id: "u-601",
        author: "Logistics Team",
        timestamp: "29 Nov, 10:45 AM",
        note: "Material staged in Bay 3; dispatch hold requested by client site engineer until Dec 3.",
      },
    ],
  },
];

let initPromise = null;

const ensureEmployeeProjectsTable = async () => {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.employee_projects (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        client_name TEXT NOT NULL DEFAULT '',
        site_location TEXT DEFAULT '',
        measured_area TEXT DEFAULT '',
        employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
        user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
        assigned_to_name TEXT DEFAULT 'All',
        my_role TEXT DEFAULT 'Site Execution Lead',
        project_lead TEXT DEFAULT '',
        stage TEXT NOT NULL DEFAULT 'Site Visit',
        status TEXT NOT NULL DEFAULT 'Pending',
        priority TEXT NOT NULL DEFAULT 'Medium',
        progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
        start_date DATE,
        target_date DATE,
        next_milestone TEXT DEFAULT '',
        summary TEXT DEFAULT '',
        deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
        updates JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_employee_projects_employee_id
        ON public.employee_projects(employee_id);
      CREATE INDEX IF NOT EXISTS idx_employee_projects_user_id
        ON public.employee_projects(user_id);
      CREATE INDEX IF NOT EXISTS idx_employee_projects_status
        ON public.employee_projects(status);
    `);

    const countResult = await pool.query(
      `SELECT COUNT(*)::integer AS total FROM public.employee_projects`
    );

    if (countResult.rows[0].total === 0) {
      for (const proj of SEED_PROJECTS) {
        await pool.query(
          `
          INSERT INTO public.employee_projects (
            id, code, name, client_name, site_location, measured_area,
            assigned_to_name, my_role, project_lead, stage, status, priority,
            progress, start_date, target_date, next_milestone, summary,
            deliverables, updates
          )
          VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $16, $17,
            $18::jsonb, $19::jsonb
          )
          ON CONFLICT (code) DO NOTHING
          `,
          [
            proj.id,
            proj.code,
            proj.name,
            proj.clientName,
            proj.siteLocation,
            proj.measuredArea,
            proj.assignedToName,
            proj.myRole,
            proj.projectLead,
            proj.stage,
            proj.status,
            proj.priority,
            proj.progress,
            proj.startDate,
            proj.targetDate,
            proj.nextMilestone,
            proj.summary,
            JSON.stringify(proj.deliverables),
            JSON.stringify(proj.updates),
          ]
        );
      }
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
};

const getAllEmployeeProjects = async () => {
  await ensureEmployeeProjectsTable();
  const result = await pool.query(`
    SELECT ${PROJECT_COLUMNS}
    FROM public.employee_projects
    ORDER BY
      CASE status
        WHEN 'In Progress' THEN 1
        WHEN 'Pending' THEN 2
        WHEN 'On Hold' THEN 3
        ELSE 4
      END,
      target_date ASC NULLS LAST,
      created_at DESC
  `);
  return result.rows;
};

const getProjectsForEmployee = async ({ userId, employeeId, employeeName }) => {
  await ensureEmployeeProjectsTable();
  const result = await pool.query(
    `
    SELECT ${PROJECT_COLUMNS}
    FROM public.employee_projects
    WHERE user_id = $1
       OR ($2::uuid IS NOT NULL AND employee_id = $2::uuid)
       OR (
         $3 <> ''
         AND LOWER(TRIM(COALESCE(assigned_to_name, ''))) = LOWER(TRIM($3))
       )
       OR (
         user_id IS NULL
         AND employee_id IS NULL
         AND COALESCE(NULLIF(TRIM(assigned_to_name), ''), 'All') = 'All'
       )
    ORDER BY
      CASE status
        WHEN 'In Progress' THEN 1
        WHEN 'Pending' THEN 2
        WHEN 'On Hold' THEN 3
        ELSE 4
      END,
      target_date ASC NULLS LAST,
      created_at DESC
    `,
    [userId || null, employeeId || null, employeeName || ""]
  );
  return result.rows;
};

const getEmployeeProjectById = async (id) => {
  await ensureEmployeeProjectsTable();
  const result = await pool.query(
    `
    SELECT ${PROJECT_COLUMNS}
    FROM public.employee_projects
    WHERE id = $1
    LIMIT 1
    `,
    [id]
  );
  return result.rows[0] || null;
};

const createEmployeeProject = async (data) => {
  await ensureEmployeeProjectsTable();
  const id = data.id || `prj-${randomUUID().slice(0, 8)}`;
  const code =
    data.code && String(data.code).trim()
      ? String(data.code).trim()
      : `PD-PRJ-${Math.floor(300 + Math.random() * 700)}`;

  const result = await pool.query(
    `
    INSERT INTO public.employee_projects (
      id, code, name, client_name, site_location, measured_area,
      employee_id, user_id, assigned_to_name, my_role, project_lead,
      stage, status, priority, progress, start_date, target_date,
      next_milestone, summary, deliverables, updates
    )
    VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10, $11,
      $12, $13, $14, $15, $16, $17,
      $18, $19, $20::jsonb, $21::jsonb
    )
    RETURNING ${PROJECT_COLUMNS}
    `,
    [
      id,
      code,
      String(data.name).trim(),
      data.clientName || "",
      data.siteLocation || "",
      data.measuredArea || "",
      data.employeeId || null,
      data.userId || null,
      data.assignedToName || "All",
      data.myRole || "Site Execution Lead",
      data.projectLead || "",
      ALLOWED_STAGES.includes(data.stage) ? data.stage : "Site Visit",
      ALLOWED_STATUSES.includes(data.status) ? data.status : "Pending",
      ALLOWED_PRIORITIES.includes(data.priority) ? data.priority : "Medium",
      Math.min(100, Math.max(0, Number(data.progress) || 0)),
      data.startDate || null,
      data.targetDate || null,
      data.nextMilestone || "",
      data.summary || "",
      JSON.stringify(Array.isArray(data.deliverables) ? data.deliverables : []),
      JSON.stringify(Array.isArray(data.updates) ? data.updates : []),
    ]
  );

  return result.rows[0];
};

const updateEmployeeProjectStatus = async (
  id,
  { status, stage, progress, nextMilestone }
) => {
  await ensureEmployeeProjectsTable();

  const current = await getEmployeeProjectById(id);
  if (!current) return null;

  let nextStatus =
    status && ALLOWED_STATUSES.includes(status) ? status : current.status;
  let nextStage =
    stage && ALLOWED_STAGES.includes(stage) ? stage : current.stage;
  let nextProgress =
    progress !== undefined && progress !== null
      ? Math.min(100, Math.max(0, Number(progress)))
      : current.progress;

  if (status === "Completed") {
    nextStage = "Completed";
    nextProgress = 100;
  } else if (stage === "Completed" && !status) {
    nextStatus = "Completed";
    nextProgress = 100;
  } else if (
    status &&
    status !== "Completed" &&
    current.stage === "Completed" &&
    !stage
  ) {
    nextStage = "Installation";
  }

  const resolvedMilestone =
    nextMilestone !== undefined ? String(nextMilestone) : current.nextMilestone;

  const result = await pool.query(
    `
    UPDATE public.employee_projects
    SET
      status = $2,
      stage = $3,
      progress = $4,
      next_milestone = $5,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
    RETURNING ${PROJECT_COLUMNS}
    `,
    [id, nextStatus, nextStage, nextProgress, resolvedMilestone]
  );

  return result.rows[0] || null;
};

const updateEmployeeProjectDeliverables = async (id, deliverables) => {
  await ensureEmployeeProjectsTable();

  const current = await getEmployeeProjectById(id);
  if (!current) return null;

  const list = Array.isArray(deliverables) ? deliverables : [];
  const doneCount = list.filter((d) => Boolean(d.done)).length;
  const computedProgress =
    list.length > 0 ? Math.round((doneCount / list.length) * 100) : current.progress;

  const result = await pool.query(
    `
    UPDATE public.employee_projects
    SET
      deliverables = $2::jsonb,
      progress = $3,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
    RETURNING ${PROJECT_COLUMNS}
    `,
    [id, JSON.stringify(list), computedProgress]
  );

  return result.rows[0] || null;
};

const addEmployeeProjectNote = async (id, noteEntry) => {
  await ensureEmployeeProjectsTable();

  const current = await getEmployeeProjectById(id);
  if (!current) return null;

  const existingUpdates = Array.isArray(current.updates) ? current.updates : [];
  const nextUpdates = [noteEntry, ...existingUpdates];

  const result = await pool.query(
    `
    UPDATE public.employee_projects
    SET
      updates = $2::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
    RETURNING ${PROJECT_COLUMNS}
    `,
    [id, JSON.stringify(nextUpdates)]
  );

  return result.rows[0] || null;
};

const deleteEmployeeProject = async (id) => {
  await ensureEmployeeProjectsTable();
  const result = await pool.query(
    `DELETE FROM public.employee_projects WHERE id = $1 RETURNING id`,
    [id]
  );
  return result.rows[0] || null;
};

module.exports = {
  ALLOWED_STATUSES,
  ALLOWED_STAGES,
  ALLOWED_PRIORITIES,
  ensureEmployeeProjectsTable,
  getAllEmployeeProjects,
  getProjectsForEmployee,
  getEmployeeProjectById,
  createEmployeeProject,
  updateEmployeeProjectStatus,
  updateEmployeeProjectDeliverables,
  addEmployeeProjectNote,
  deleteEmployeeProject,
};
