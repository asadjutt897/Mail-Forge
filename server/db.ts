import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import pg from "pg";
import Database from "better-sqlite3";
import * as schema from "@shared/schema";

const { Pool } = pg;

const isLocalSqlite = !process.env.DATABASE_URL || process.env.USE_SQLITE === 'true';

let db: any;
let pool: any = null;

if (isLocalSqlite) {
  // SQLite for local Windows development - no password needed
  const sqlite = new Database("coldreach.db");
  db = drizzleSqlite(sqlite, { schema });
  console.log("Using SQLite database (local mode)");
} else {
  // PostgreSQL for Replit/production
  pool = new Pool({ connectionString: process.env.DATABASE_URL });
  db = drizzlePg(pool, { schema });
  console.log("Using PostgreSQL database");
}

export { db, pool };
