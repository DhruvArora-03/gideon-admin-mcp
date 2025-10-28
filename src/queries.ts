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
