const fs = require('node:fs');
const path = require('node:path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Apply any pending .sql migration files in alphabetical order and track them in schema_migrations.
 */
function runMigrations(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const appliedRows = db.prepare('SELECT name FROM schema_migrations').all();
  const appliedSet = new Set(appliedRows.map((row) => row.name));

  const applied = [];
  const skipped = [];

  const insertStmt = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)');

  for (const file of files) {
    if (appliedSet.has(file)) {
      skipped.push(file);
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

    db.exec('BEGIN;');
    try {
      db.exec(sql);
      insertStmt.run(file);
      db.exec('COMMIT;');
      applied.push(file);
    } catch (err) {
      db.exec('ROLLBACK;');
      throw new Error(`Migration "${file}" failed: ${err.message}`);
    }
  }

  return { applied, skipped };
}

module.exports = { runMigrations, MIGRATIONS_DIR };

if (require.main === module) {
  require('dotenv').config();
  const { initDB, closeDB } = require('../config/db');
  try {
    initDB();
    console.log('Migrations are up to date.');
  } finally {
    closeDB();
  }
}
