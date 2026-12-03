const pool = require("../config/db");

let ensurePromise = null;

const ensureEmployeeProfileColumns = async () => {
  if (ensurePromise) return ensurePromise;

  ensurePromise = (async () => {
    await pool.query(`
      ALTER TABLE public.employees
        ADD COLUMN IF NOT EXISTS address text,
        ADD COLUMN IF NOT EXISTS joining_date date,
        ADD COLUMN IF NOT EXISTS profile_photo text;
    `);
  })().catch((err) => {
    ensurePromise = null;
    throw err;
  });

  return ensurePromise;
};

const PROFILE_SELECT = `
  id,
  user_id,
  full_name,
  email,
  phone,
  address,
  designation,
  department,
  COALESCE(
    to_char(joining_date, 'YYYY-MM-DD'),
    to_char(created_at, 'YYYY-MM-DD')
  ) AS joining_date,
  status,
  profile_photo,
  created_at,
  updated_at
`;

const formatProfileRow = (row) => {
  if (!row) return null;
  return {
    employeeId: row.id,
    userId: row.user_id,
    fullName: row.full_name || "",
    email: row.email || "",
    phone: row.phone || "",
    address: row.address || "",
    designation: row.designation || "",
    department: row.department || "",
    joiningDate: row.joining_date || null,
    status: row.status || "Active",
    profilePhoto: row.profile_photo || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
};

const findEmployeeProfileByUserId = async (userId) => {
  await ensureEmployeeProfileColumns();
  const result = await pool.query(
    `SELECT ${PROFILE_SELECT}
     FROM public.employees
     WHERE user_id = $1
     LIMIT 1`,
    [userId]
  );

  return formatProfileRow(result.rows[0]);
};

const updatePersonalProfile = async (userId, { fullName, phone, address }) => {
  await ensureEmployeeProfileColumns();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT id, status
       FROM public.employees
       WHERE user_id = $1
       LIMIT 1`,
      [userId]
    );

    if (existing.rowCount === 0) {
      const err = new Error("No employee profile is linked to this account.");
      err.statusCode = 404;
      throw err;
    }

    const updated = await client.query(
      `UPDATE public.employees
       SET full_name = $1,
           phone = $2,
           address = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $4
       RETURNING ${PROFILE_SELECT}`,
      [fullName, phone || null, address || null, userId]
    );

    await client.query(
      `UPDATE public.users
       SET full_name = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [fullName, userId]
    );

    await client.query("COMMIT");
    return formatProfileRow(updated.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const updateProfilePhoto = async (userId, profilePhoto) => {
  await ensureEmployeeProfileColumns();
  const result = await pool.query(
    `UPDATE public.employees
     SET profile_photo = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $2
     RETURNING ${PROFILE_SELECT}`,
    [profilePhoto || null, userId]
  );

  return formatProfileRow(result.rows[0]);
};

module.exports = {
  ensureEmployeeProfileColumns,
  findEmployeeProfileByUserId,
  updatePersonalProfile,
  updateProfilePhoto,
};
