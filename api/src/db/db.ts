import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

if (!process.env.DATABASE_URL) {
	console.error("DATABASE_URL not set")
	process.exit(1)
}

const pool = new Pool({
  	connectionString: process.env.DATABASE_URL,
	ssl: process.env.DATABASE_SSL ? { rejectUnauthorized: false } : false
})

export const db = drizzle(pool)