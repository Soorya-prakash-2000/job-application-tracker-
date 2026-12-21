const fs = require('node:fs');
const JobApplication = require('../models/JobApplication');
const {
  validateResumeUpload,
  saveResumeFile,
  resolveResumePath,
  removeResumeFile,
} = require('../config/uploads');

const { APPLICATION_STATUSES, JOB_TYPES } = JobApplication;

const FIELD_LIMITS = [
  ['company', 120, 'Company name'],
  ['position', 120, 'Position'],
  ['location', 120, 'Location'],
  ['salary', 80, 'Salary'],
  ['jobUrl', 500, 'Job URL'],
  ['notes', 2000, 'Notes'],
];

function parsePositiveId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function pickApplicationFields(body = {}) {
  const fields = {};
  if (body.company !== undefined) fields.company = String(body.company).trim();
  if (body.position !== undefined) fields.position = String(body.position).trim();
  if (body.status !== undefined) fields.status = body.status;
  if (body.location !== undefined) fields.location = String(body.location).trim();
  if (body.salary !== undefined) fields.salary = String(body.salary).trim();
  if (body.jobType !== undefined) fields.jobType = body.jobType;
  if (body.appliedDate !== undefined && body.appliedDate !== '') {
    fields.appliedDate = body.appliedDate;
  }
  if (body.jobUrl !== undefined) fields.jobUrl = String(body.jobUrl).trim();
  if (body.notes !== undefined) fields.notes = String(body.notes).trim();
  return fields;
}

function validateApplicationFields(fields, { requireCore = false } = {}) {
  if (requireCore && (!fields.company || !fields.position)) {
    return 'Company and position are required.';
  }
  if (!requireCore && fields.company !== undefined && !fields.company) {
    return 'Company name cannot be empty.';
  }
  if (!requireCore && fields.position !== undefined && !fields.position) {
    return 'Position cannot be empty.';
  }
  if (fields.status !== undefined && !APPLICATION_STATUSES.includes(fields.status)) {
    return 'Invalid application status.';
  }
  if (fields.jobType !== undefined && !JOB_TYPES.includes(fields.jobType)) {
    return 'Invalid job type.';
  }
  for (const [key, maxLen, label] of FIELD_LIMITS) {
    if (fields[key] !== undefined && fields[key].length > maxLen) {
      return `${label} cannot exceed ${maxLen} characters.`;
    }
  }
  return null;
}

/**
 * Return dashboard status counts and conversion rates for the current user.
 */
function getStats(req, res, next) {
  try {
    const stats = JobApplication.getStatsByUser(req.user.id);
    return res.json(stats);
  } catch (err) {
    return next(err);
  }
}

/**
 * List applications for the current user with optional search, status, and sort.
 */
function listApplications(req, res, next) {
  try {
    const { search = '', status = 'All', sort = 'newest' } = req.query;

    if (status && status !== 'All' && !APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status filter.' });
    }

    const applications = JobApplication.findByUser({
      userId: req.user.id,
      search,
      status,
      sort,
    });

    return res.json({
      applications,
      total: applications.length,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Fetch a single job application owned by the current user.
 */
function getApplication(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const application = JobApplication.findOneByIdAndUser(id, req.user.id);
    if (!application) {
      return res.status(404).json({ message: 'Job application not found.' });
    }

    return res.json({ application });
  } catch (err) {
    return next(err);
  }
}

/**
 * Create a new job application for the current user.
 */
function createApplication(req, res, next) {
  try {
    const fields = pickApplicationFields(req.body);
    const validationErr = validateApplicationFields(fields, { requireCore: true });
    if (validationErr) {
      return res.status(400).json({ message: validationErr });
    }

    const application = JobApplication.create({
      ...fields,
      userId: req.user.id,
    });

    return res.status(201).json({
      message: 'Application added successfully.',
      application,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Update an existing job application owned by the current user.
 */
function updateApplication(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const fields = pickApplicationFields(req.body);
    const validationErr = validateApplicationFields(fields, { requireCore: false });
    if (validationErr) {
      return res.status(400).json({ message: validationErr });
    }

    const application = JobApplication.updateByIdAndUser(id, req.user.id, fields);
    if (!application) {
      return res.status(404).json({ message: 'Job application not found.' });
    }

    return res.json({
      message: 'Application updated successfully.',
      application,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Delete a job application owned by the current user.
 */
function deleteApplication(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const existingResume = JobApplication.findResumeByIdAndUser(id, req.user.id);
    const deleted = JobApplication.deleteByIdAndUser(id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Job application not found.' });
    }

    if (existingResume) {
      removeResumeFile(existingResume.storedName);
    }

    return res.json({
      message: 'Application deleted successfully.',
      id,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Upload or replace a PDF/Word resume attached to a job application.
 */
function uploadResume(req, res, next) {
  let newlySavedName = null;
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const existingApp = JobApplication.findOneByIdAndUser(id, req.user.id);
    if (!existingApp) {
      return res.status(404).json({ message: 'Job application not found.' });
    }

    const rawFilename = req.headers['x-resume-filename'];
    const validation = validateResumeUpload(rawFilename, req.body);
    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    const previousResume = JobApplication.findResumeByIdAndUser(id, req.user.id);
    newlySavedName = saveResumeFile(validation.ext, req.body);

    const updatedApp = JobApplication.updateResumeByIdAndUser(id, req.user.id, {
      originalName: validation.originalName,
      storedName: newlySavedName,
      mimeType: validation.mimeType,
      size: validation.size,
    });

    if (!updatedApp) {
      removeResumeFile(newlySavedName);
      return res.status(404).json({ message: 'Job application not found.' });
    }

    if (previousResume) {
      removeResumeFile(previousResume.storedName);
    }

    return res.json({
      message: 'Resume uploaded successfully.',
      application: updatedApp,
    });
  } catch (err) {
    if (newlySavedName) {
      removeResumeFile(newlySavedName);
    }
    return next(err);
  }
}

/**
 * Download the PDF/Word resume attached to a job application.
 */
function downloadResume(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const resume = JobApplication.findResumeByIdAndUser(id, req.user.id);
    if (!resume) {
      return res.status(404).json({ message: 'Resume not found for this application.' });
    }

    const filePath = resolveResumePath(resume.storedName);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Resume file is missing on the server.' });
    }

    const stat = fs.statSync(filePath);
    const asciiFallback = resume.originalName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const encodedUtf8 = encodeURIComponent(resume.originalName);
    const dispositionType = req.query.inline === '1' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', resume.mimeType);
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', String(stat.size));

    return fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    return next(err);
  }
}

/**
 * Remove the resume attached to a job application.
 */
function deleteResume(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const existingApp = JobApplication.findOneByIdAndUser(id, req.user.id);
    if (!existingApp) {
      return res.status(404).json({ message: 'Job application not found.' });
    }

    const previousResume = JobApplication.findResumeByIdAndUser(id, req.user.id);
    const updatedApp = JobApplication.clearResumeByIdAndUser(id, req.user.id);

    if (previousResume) {
      removeResumeFile(previousResume.storedName);
    }

    return res.json({
      message: 'Resume removed successfully.',
      application: updatedApp,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getStats,
  listApplications,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
  uploadResume,
  downloadResume,
  deleteResume,
};
