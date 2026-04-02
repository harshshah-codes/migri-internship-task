import * as fs from "node:fs";
import * as path from "node:path";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("Missing Supabase environment variables");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const migrationsDir = path.join(__dirname, "../supabase/migrations");

function getMigrationFiles(): string[] {
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return files;
}

async function executeStatement(sql: string, fileName: string): Promise<void> {
  const { error } = await supabase.rpc("pg_execute", { query: sql });
  if (error) {
    const ignorePatterns = [
      "already exists",
      "already has a primary key",
      "duplicate key",
      "conflict",
      "duplicate object",
      "does not exist",
      "cannot drop",
      "must be owner of",
      "must be owner of table",
    ];

    const shouldIgnore = ignorePatterns.some((pattern) =>
      error.message.toLowerCase().includes(pattern.toLowerCase()),
    );

    if (!shouldIgnore) {
      console.log(`[${fileName}] Error: ${error.message}`);
      console.log(`  Query: ${sql.slice(0, 100)}...`);
    }
  }
}

async function runMigration(fileName: string): Promise<void> {
  const filePath = path.join(migrationsDir, fileName);
  const sql = fs.readFileSync(filePath, "utf-8");

  const statements = sql
    .split(/;[\r\n]*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--"));

  console.log(
    `\nRunning migration: ${fileName} (${statements.length} statements)`,
  );

  for (const statement of statements) {
    await executeStatement(statement, fileName);
  }

  console.log(`Completed: ${fileName}`);
}

async function migrate(): Promise<void> {
  console.log("Starting database migrations...");
  console.log(`Migrations directory: ${migrationsDir}`);

  const files = getMigrationFiles();

  if (files.length === 0) {
    console.log("No migration files found.");
    return;
  }

  console.log(`Found ${files.length} migration file(s):`);
  for (const f of files) {
    console.log(`  - ${f}`);
  }

  for (const file of files) {
    await runMigration(file);
  }

  console.log("\nAll migrations complete!");
}

migrate().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
