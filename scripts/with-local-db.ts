import EmbeddedPostgres from "embedded-postgres";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PG_DATA_DIR = path.resolve(
  process.cwd(),
  process.env.LOCAL_PG_DIR ?? ".pgdata"
);
const DB_NAME = "refermatch";
const DB_USER = "refermatch";
const DB_PASS = "refermatch";
const DB_PORT = Number(process.env.LOCAL_PG_PORT ?? 5432);

async function main() {
  const command = process.argv.slice(2).join(" ");
  if (!command) {
    console.error("Usage: tsx scripts/with-local-db.ts <command>");
    process.exit(1);
  }

  const isInitialized = fs.existsSync(path.join(PG_DATA_DIR, "PG_VERSION"));
  const pg = new EmbeddedPostgres({
    databaseDir: PG_DATA_DIR,
    user: DB_USER,
    password: DB_PASS,
    port: DB_PORT,
    persistent: true,
    onLog: () => {},
  });

  if (!isInitialized) {
    await pg.initialise();
  }

  await pg.start();
  try {
    await pg.createDatabase(DB_NAME);
  } catch {
    // Already exists
  }

  const exitCode = await new Promise<number>((resolve) => {
    const child = spawn(command, {
      stdio: "inherit",
      shell: true,
      env: {
        ...process.env,
        DATABASE_URL: `postgresql://${DB_USER}:${DB_PASS}@localhost:${DB_PORT}/${DB_NAME}?schema=public`,
      },
    });
    child.on("exit", (code) => resolve(code ?? 1));
  });

  await pg.stop();
  process.exit(exitCode);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
