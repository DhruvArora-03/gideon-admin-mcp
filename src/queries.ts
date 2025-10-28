import { env } from "cloudflare:workers";
import { Client } from "pg";

const connectToDB = async () => {
  const sql = new Client({ connectionString: env.DB_URL });
  await sql.connect();

  return sql;
};

const runQuery = async (query: string) => {
  const sql = await connectToDB();
  const res = await sql.query(query);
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
