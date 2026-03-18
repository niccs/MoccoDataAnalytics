import { Pool } from "pg";

export const pool = new Pool({
  user: "moco_user",
  host: "localhost",
  database: "moco_analytics",
  password: "moco_password",
  port: 5432,
});
