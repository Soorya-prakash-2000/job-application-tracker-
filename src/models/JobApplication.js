const { getDB } = require('../config/db');

const APPLICATION_STATUSES = ['Applied', 'Interview', 'Selected', 'Rejected'];
const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Remote'];

const SELECT_COLUMNS = `
  id, user_id, company, position, status, location, salary, job_type,
  applied_date, job_url, notes,
  resume_original_name, resume_mime_type, resume_size,
  created_at, updated_at
`;

const SORT_SQL = {
  newest: 'applied_date DESC, id DESC',
  oldest: 'applied_date ASC, id ASC',
  company: 'LOWER(company) ASC, applied_date DESC',
  updated: 'updated_at DESC, id DESC',
};

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapApplication(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    company: row.company,
    position: row.position,
    status: row.status,
    location: row.location,
    salary: row.salary,
    jobType: row.job_type,
    appliedDate: row.applied_date,
    jobUrl: row.job_url,
    notes: row.notes,
    resume: row.resume_original_name
      ? {
          originalName: row.resume_original_name,
          mimeType: row.resume_mime_type,
          size: Number(row.resume_size || 0),
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeAppliedDate(val) {
  if (!val) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    const err = new Error('Invalid applied date.');
    err.status = 400;
    throw err;
  }
  return parsed.toISOString().slice(0, 10);
}

const JobApplication = {
  APPLICATION_STATUSES,
  JOB_TYPES,

  findByUser({ userId, search = '', status = 'All', sort = 'newest' }) {
    const db = getDB();
    const conditions = ['user_id = ?'];
    const params = [Number(userId)];

    if (status && status !== 'All') {
      conditions.push('status = ?');
      params.push(status);
    }

    const trimmedSearch = String(search).trim();
    if (trimmedSearch) {
      const pattern = `%${escapeLike(trimmedSearch.toLowerCase())}%`;
      conditions.push(
        "(LOWER(company) LIKE ? ESCAPE '\\' OR LOWER(position) LIKE ? ESCAPE '\\' OR LOWER(location) LIKE ? ESCAPE '\\')"
      );
      params.push(pattern, pattern, pattern);
    }

    const orderBy = SORT_SQL[sort] || SORT_SQL.newest;
    const sql = `
      SELECT ${SELECT_COLUMNS}
      FROM job_applications
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderBy}
    `;

    const rows = db.prepare(sql).all(...params);
    return rows.map(mapApplication);
  },

  findOneByIdAndUser(id, userId) {
    const db = getDB();
    const row = db
      .prepare(
        `SELECT ${SELECT_COLUMNS}
         FROM job_applications
         WHERE id = ? AND user_id = ?`
      )
      .get(Number(id), Number(userId));
    return mapApplication(row);
  },

  findResumeByIdAndUser(id, userId) {
    const db = getDB();
    const row = db
      .prepare(
        `SELECT resume_original_name, resume_stored_name, resume_mime_type, resume_size
         FROM job_applications
         WHERE id = ? AND user_id = ?`
      )
      .get(Number(id), Number(userId));
    if (!row || !row.resume_stored_name) return null;
    return {
      originalName: row.resume_original_name,
      storedName: row.resume_stored_name,
      mimeType: row.resume_mime_type,
      size: Number(row.resume_size || 0),
    };
  },

  updateResumeByIdAndUser(id, userId, { originalName, storedName, mimeType, size }) {
    const db = getDB();
    const result = db
      .prepare(
        `UPDATE job_applications
         SET resume_original_name = ?,
             resume_stored_name = ?,
             resume_mime_type = ?,
             resume_size = ?,
             updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      )
      .run(originalName, storedName, mimeType, Number(size), Number(id), Number(userId));

    if (result.changes === 0) return null;
    return this.findOneByIdAndUser(id, userId);
  },

  clearResumeByIdAndUser(id, userId) {
    const db = getDB();
    const result = db
      .prepare(
        `UPDATE job_applications
         SET resume_original_name = '',
             resume_stored_name = '',
             resume_mime_type = '',
             resume_size = 0,
             updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      )
      .run(Number(id), Number(userId));

    if (result.changes === 0) return null;
    return this.findOneByIdAndUser(id, userId);
  },

  create({
    userId,
    company,
    position,
    status = 'Applied',
    location = '',
    salary = '',
    jobType = 'Full-time',
    appliedDate,
    jobUrl = '',
    notes = '',
  }) {
    const db = getDB();
    const normalizedDate = normalizeAppliedDate(appliedDate);

    const result = db
      .prepare(
        `INSERT INTO job_applications
         (user_id, company, position, status, location, salary, job_type, applied_date, job_url, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        Number(userId),
        company,
        position,
        status,
        location,
        salary,
        jobType,
        normalizedDate,
        jobUrl,
        notes
      );

    return this.findOneByIdAndUser(result.lastInsertRowid, userId);
  },

  updateByIdAndUser(id, userId, fields) {
    const columnMap = {
      company: 'company',
      position: 'position',
      status: 'status',
      location: 'location',
      salary: 'salary',
      jobType: 'job_type',
      appliedDate: 'applied_date',
      jobUrl: 'job_url',
      notes: 'notes',
    };

    const setClauses = [];
    const params = [];

    for (const [key, column] of Object.entries(columnMap)) {
      if (fields[key] !== undefined) {
        const value = key === 'appliedDate' ? normalizeAppliedDate(fields[key]) : fields[key];
        setClauses.push(`${column} = ?`);
        params.push(value);
      }
    }

    if (setClauses.length === 0) {
      return this.findOneByIdAndUser(id, userId);
    }

    setClauses.push("updated_at = datetime('now')");
    params.push(Number(id), Number(userId));

    const db = getDB();
    const result = db
      .prepare(
        `UPDATE job_applications
         SET ${setClauses.join(', ')}
         WHERE id = ? AND user_id = ?`
      )
      .run(...params);

    if (result.changes === 0) {
      return null;
    }

    return this.findOneByIdAndUser(id, userId);
  },

  deleteByIdAndUser(id, userId) {
    const db = getDB();
    const result = db
      .prepare('DELETE FROM job_applications WHERE id = ? AND user_id = ?')
      .run(Number(id), Number(userId));
    return result.changes > 0;
  },

  getStatsByUser(userId) {
    const db = getDB();
    const rows = db
      .prepare(
        `SELECT status, COUNT(*) AS count
         FROM job_applications
         WHERE user_id = ?
         GROUP BY status`
      )
      .all(Number(userId));

    const counts = {
      Applied: 0,
      Interview: 0,
      Selected: 0,
      Rejected: 0,
    };

    for (const row of rows) {
      if (Object.prototype.hasOwnProperty.call(counts, row.status)) {
        counts[row.status] = Number(row.count);
      }
    }

    const total = counts.Applied + counts.Interview + counts.Selected + counts.Rejected;
    const progressed = counts.Interview + counts.Selected;
    const responseRate = total > 0 ? Math.round(((progressed + counts.Rejected) / total) * 100) : 0;
    const interviewRate = total > 0 ? Math.round((progressed / total) * 100) : 0;
    const selectionRate = total > 0 ? Math.round((counts.Selected / total) * 100) : 0;

    return {
      total,
      applied: counts.Applied,
      interview: counts.Interview,
      selected: counts.Selected,
      rejected: counts.Rejected,
      responseRate,
      interviewRate,
      selectionRate,
    };
  },
};

module.exports = JobApplication;
module.exports.APPLICATION_STATUSES = APPLICATION_STATUSES;
module.exports.JOB_TYPES = JOB_TYPES;
