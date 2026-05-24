import pg from "pg";

const { Pool } = pg;

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export function makePool() {
  const connectionString = process.env.DATABASE_URL || process.env.database || requireEnv("DATABASE_URL");
  return new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
  });
}
