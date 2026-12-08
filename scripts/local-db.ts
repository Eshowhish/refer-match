import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
import path from "node:path";

const PG_DATA_DIR = path.resolve(process.cwd(), ".pgdata");
const DB_NAME = "refermatch";
const DB_USER = "refermatch";
const DB_PASS = "refermatch";
const DB_PORT = Number(process.env.LOCAL_PG_PORT ?? 5432);

async function main() {
  const isInitialized = fs.existsSync(path.join(PG_DATA_DIR, "PG_VERSION"));

  const pg = new EmbeddedPostgres({
    databaseDir: PG_DATA_DIR,
    user: DB_USER,
    password: DB_PASS,
    port: DB_PORT,
    persistent: true,
    onLog: (msg) => {
      if (process.env.DEBUG_PG === "true") {
        console.log("[pg]", msg);
      }
    },
  });

  if (!isInitialized) {
    console.log(`Initializing local PostgreSQL cluster in ${PG_DATA_DIR}...`);
    await pg.initialise();
  }

  console.log(`Starting local PostgreSQL on port ${DB_PORT}...`);
  await pg.start();

  try {
    await pg.createDatabase(DB_NAME);
    console.log(`Created database "${DB_NAME}".`);
  } catch {
    // Database already exists
  }

  console.log(
    `Local PostgreSQL ready: postgresql://${DB_USER}:${DB_PASS}@localhost:${DB_PORT}/${DB_NAME}`
  );

  const shutdown = async () => {
    console.log("\nStopping local PostgreSQL...");
    await pg.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start local PostgreSQL:", err);
  process.exit(1);
});
