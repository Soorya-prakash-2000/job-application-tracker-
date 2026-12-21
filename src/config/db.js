const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { runMigrations } = require('../database/migrator');

let dbInstance = null;

/**
 * Initialize SQLite database connection and apply any pending migrations.
 */
function initDB(dbPath = process.env.SQLITE_DB_PATH || path.join(__dirname, '..', '..', 'data', 'job_tracker.db')) {
  if (dbInstance) {
    return dbInstance;
  }

  if (dbPath !== ':memory:') {
    const resolvedPath = path.resolve(dbPath);
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    dbInstance = new DatabaseSync(resolvedPath);
    dbInstance.exec('PRAGMA busy_timeout = 5000;');
    try {
      dbInstance.exec('PRAGMA journal_mode = DELETE;');
    } catch {
      // Ignore if another viewer currently holds a lock on the journal mode
    }
    console.log(`SQLite connected: ${resolvedPath}`);
  } else {
    dbInstance = new DatabaseSync(':memory:');
  }

  const { applied } = runMigrations(dbInstance);
  if (applied.length > 0 && dbPath !== ':memory:') {
    console.log(`Applied migrations: ${applied.join(', ')}`);
  }

  return dbInstance;
}

function getDB() {
  if (!dbInstance) {
    return initDB();
  }
  return dbInstance;
}

function closeDB() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = { initDB, getDB, closeDB };
