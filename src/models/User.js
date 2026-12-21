const bcrypt = require('bcryptjs');
const { getDB } = require('../config/db');

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const User = {
  findByEmail(email) {
    const db = getDB();
    const row = db
      .prepare('SELECT id, name, email, password, created_at, updated_at FROM users WHERE email = ?')
      .get(String(email).trim().toLowerCase());
    return row || null;
  },

  findById(id) {
    const db = getDB();
    const row = db
      .prepare('SELECT id, name, email, created_at, updated_at FROM users WHERE id = ?')
      .get(Number(id));
    return mapUser(row);
  },

  async create({ name, email, password }) {
    const trimmedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      const err = new Error('Name must be between 2 and 80 characters.');
      err.status = 400;
      throw err;
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      const err = new Error('Please provide a valid email address.');
      err.status = 400;
      throw err;
    }

    if (rawPassword.length < 6) {
      const err = new Error('Password must be at least 6 characters.');
      err.status = 400;
      throw err;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    const db = getDB();
    const result = db
      .prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)')
      .run(trimmedName, normalizedEmail, hashedPassword);

    return this.findById(result.lastInsertRowid);
  },

  async comparePassword(candidatePassword, hashedPassword) {
    return bcrypt.compare(String(candidatePassword || ''), hashedPassword);
  },
};

module.exports = User;
