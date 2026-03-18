import { Pool } from "pg";

const pool = new Pool({
  user: "moco_user",
  host: "localhost",
  database: "moco_analytics",
  password: "moco_password",
  port: 5432,
});

async function migrate() {
  const client = await pool.connect();
  try {
    console.log("--- Running Migrations ---");
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS clients_search (
        id               UUID PRIMARY KEY,
        name             VARCHAR(255) NOT NULL,
        business_type    VARCHAR(50),
        priority         VARCHAR(10),
        moco_wallet_share INTEGER,
        upside_value     DECIMAL,
        ingredients_flat TEXT,
        top_gaps         TEXT,
        gap_count        INTEGER
      )
    `);

    await client.query(`
      ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS ingredients_flat TEXT
    `);
    await client.query(`
      ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS top_gaps TEXT
    `);
    await client.query(`
      ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS gap_count INTEGER
    `);
    await client.query(`ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS lat FLOAT`);
    await client.query(`ALTER TABLE clients_search ADD COLUMN IF NOT EXISTS lng FLOAT`);

    await client.query(`
      CREATE TABLE IF NOT EXISTS warehouse_details (
        client_id         UUID PRIMARY KEY REFERENCES clients_search(id) ON DELETE CASCADE,
        menu_ingredients  JSONB,
        sku_gaps          JSONB,
        purchase_trends   JSONB,
        operational_data  JSONB,
        competitor_intel  JSONB
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS adhoc_jobs (
        id        UUID PRIMARY KEY,
        client_id UUID REFERENCES clients_search(id) ON DELETE CASCADE,
        status    VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        progress  INTEGER DEFAULT 0
      )
    `);

    await client.query(`
      ALTER TABLE adhoc_jobs ADD COLUMN IF NOT EXISTS result_url TEXT
    `);

    await client.query(`
      ALTER TABLE warehouse_details ADD COLUMN IF NOT EXISTS menu_items JSONB DEFAULT '[]'
    `);

    await client.query("COMMIT");
    console.log("--- Migrations Complete ---");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Migration failed:", err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
