import { env } from "cloudflare:workers";
import { Client } from "pg";

const connectToDB = async () => {
  const sql = new Client({ connectionString: env.DB_URL });
  await sql.connect();

  return sql;
};

const runQuery = async (query: string, params?: any[]) => {
  const sql = await connectToDB();
  const res = await sql.query(query, params);
  await sql.end();
  return res;
};

export const getAllUsers = async () => {
  const query = `
    SELECT *
    FROM profiles
  `;
  const res = await runQuery(query);
  return res.rows;
};

export const getUsersByFirstName = async (firstName: string) => {
  const query = `
    SELECT *
    FROM profiles
    WHERE first_name ILIKE $1
  `;
  const res = await runQuery(query, [firstName]);
  return res.rows;
};

export const getUserByEmail = async (email: string) => {
  const query = `
    SELECT *
    FROM profiles
    WHERE email = $1
  `;
  const res = await runQuery(query, [email]);
  return res.rows;
};

export const getUserById = async (userId: string) => {
  const query = `
    SELECT *
    FROM profiles
    WHERE id = $1
  `;
  const res = await runQuery(query, [userId]);
  return res.rows;
};

export const getUserAssignments = async (userId: string) => {
  const query = `
    SELECT a.*, s.date, s.start_time, s.end_time, s.capacity
    FROM assignments a
    JOIN slots s ON a.slot_id = s.id
    WHERE a.user_id = $1
    ORDER BY s.date, s.start_time
  `;
  const res = await runQuery(query, [userId]);
  return res.rows;
};

export const getSlotsByDate = async (date: string) => {
  const query = `
    SELECT
      s.*,
      COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_count,
      s.capacity - COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as available_spots
    FROM slots s
    LEFT JOIN assignments a ON s.id = a.slot_id
    WHERE s.date = $1
    GROUP BY s.id
    ORDER BY s.start_time
  `;
  const res = await runQuery(query, [date]);
  return res.rows;
};

export const getActiveSessions = async () => {
  const query = `
    SELECT s.*, p.first_name, p.last_name, p.email
    FROM sessions s
    JOIN profiles p ON s.user_id = p.id
    WHERE s.clock_out IS NULL
    ORDER BY s.clock_in
  `;
  const res = await runQuery(query);
  return res.rows;
};

export const getSessionsByDate = async (date: string) => {
  const query = `
    SELECT s.*, p.first_name, p.last_name, p.role
    FROM sessions s
    JOIN profiles p ON s.user_id = p.id
    WHERE DATE(s.clock_in) = $1
    ORDER BY s.clock_in
  `;
  const res = await runQuery(query, [date]);
  return res.rows;
};

export const getAssignmentsForDate = async (date: string) => {
  const query = `
    SELECT a.*, p.first_name, p.last_name, p.email, s.start_time, s.end_time
    FROM assignments a
    JOIN profiles p ON a.user_id = p.id
    JOIN slots s ON a.slot_id = s.id
    WHERE s.date = $1
    ORDER BY s.start_time, p.last_name
  `;
  const res = await runQuery(query, [date]);
  return res.rows;
};

export const calculateUserHoursWorked = async (
  userId: string,
  startDate: string,
  endDate: string
) => {
  const query = `
    SELECT
      p.id,
      p.first_name,
      p.last_name,
      COUNT(s.id) as session_count,
      SUM(EXTRACT(EPOCH FROM (s.clock_out - s.clock_in)) / 3600) as total_hours
    FROM sessions s
    JOIN profiles p ON s.user_id = p.id
    WHERE s.user_id = $1
      AND s.clock_out IS NOT NULL
      AND DATE(s.clock_in) BETWEEN $2 AND $3
    GROUP BY p.id, p.first_name, p.last_name
  `;
  const res = await runQuery(query, [userId, startDate, endDate]);
  return res.rows;
};

export const getDailyStaffingReport = async (
  startDate: string,
  endDate: string
) => {
  const query = `
    SELECT
      s.date,
      COUNT(DISTINCT s.id) as total_slots,
      SUM(s.capacity) as total_capacity,
      COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_assignments,
      COUNT(CASE WHEN a.assignment_status = 'waitlisted' THEN 1 END) as waitlisted_assignments,
      SUM(s.capacity) - COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as available_spots
    FROM slots s
    LEFT JOIN assignments a ON s.id = a.slot_id
    WHERE s.date BETWEEN $1 AND $2
    GROUP BY s.date
    ORDER BY s.date
  `;
  const res = await runQuery(query, [startDate, endDate]);
  return res.rows;
};

export const getAvailableSlots = async (date?: string) => {
  const query = `
    SELECT
      s.*,
      COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_count,
      s.capacity - COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as available_spots
    FROM slots s
    LEFT JOIN assignments a ON s.id = a.slot_id
    WHERE ($1::date IS NULL OR s.date = $1)
    GROUP BY s.id
    HAVING COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) < s.capacity
    ORDER BY s.date, s.start_time
  `;
  const res = await runQuery(query, [date || null]);
  return res.rows;
};

export const getUserScheduleSummary = async (
  userId: string,
  daysAhead: number = 7
) => {
  const query = `
    SELECT
      s.date,
      s.start_time,
      s.end_time,
      a.assignment_status,
      EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600 as hours
    FROM assignments a
    JOIN slots s ON a.slot_id = s.id
    WHERE a.user_id = $1
      AND s.date BETWEEN CURRENT_DATE AND CURRENT_DATE + $2
    ORDER BY s.date, s.start_time
  `;
  const res = await runQuery(query, [userId, daysAhead]);
  return res.rows;
};
