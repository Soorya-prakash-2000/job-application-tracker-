const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_RESUME_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED_RESUME_TYPES = {
  '.pdf': {
    mimeType: 'application/pdf',
    signatures: [Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d])], // %PDF- (allowed in first 1024 bytes)
    searchWindow: 1024,
  },
  '.doc': {
    mimeType: 'application/msword',
    signatures: [
      Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), // OLE2 Compound File
      Buffer.from('{\\rtf'), // RTF saved with .doc extension
    ],
  },
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    signatures: [Buffer.from([0x50, 0x4b, 0x03, 0x04])], // ZIP archive (OOXML)
  },
};

function getUploadsDir() {
  return process.env.RESUME_UPLOAD_DIR
    ? path.resolve(process.env.RESUME_UPLOAD_DIR)
    : path.join(__dirname, '..', '..', 'uploads', 'resumes');
}

function sanitizeOriginalFilename(rawName) {
  let decoded = '';
  try {
    decoded = decodeURIComponent(String(rawName || ''));
  } catch {
    decoded = String(rawName || '');
  }
  const base = path.basename(decoded).replace(/[\r\n\0<>:"/\\|?*]+/g, '_').trim();
  if (!base) return '';
  if (base.length <= 180) return base;
  const ext = path.extname(base);
  const stem = base.slice(0, Math.max(1, 180 - ext.length));
  return `${stem}${ext}`;
}

function hasValidSignature(buffer, allowed) {
  const windowSize = allowed.searchWindow || 0;
  if (windowSize > 0) {
    const slice = buffer.subarray(0, windowSize);
    return allowed.signatures.some((sig) => slice.indexOf(sig) !== -1);
  }
  return allowed.signatures.some(
    (sig) => buffer.length >= sig.length && buffer.subarray(0, sig.length).equals(sig)
  );
}

/**
 * Validate resume filename, size, extension, and file signature (magic bytes).
 */
function validateResumeUpload(rawFilename, buffer) {
  const originalName = sanitizeOriginalFilename(rawFilename);
  if (!originalName) {
    return { error: 'Resume filename is required.' };
  }

  const ext = path.extname(originalName).toLowerCase();
  const allowed = ALLOWED_RESUME_TYPES[ext];
  if (!allowed) {
    return { error: 'Only PDF (.pdf) and Word (.doc, .docx) files are allowed.' };
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { error: 'Uploaded resume file is empty.' };
  }

  if (buffer.length > MAX_RESUME_SIZE) {
    return { error: 'Resume file size cannot exceed 5 MB.' };
  }

  if (!hasValidSignature(buffer, allowed)) {
    return { error: `File content does not match a valid ${ext.slice(1).toUpperCase()} document.` };
  }

  return {
    originalName,
    ext,
    mimeType: allowed.mimeType,
    size: buffer.length,
  };
}

function saveResumeFile(ext, buffer) {
  const uploadsDir = getUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });
  const storedName = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(uploadsDir, storedName);
  fs.writeFileSync(fullPath, buffer);
  return storedName;
}

function resolveResumePath(storedName) {
  if (!storedName) return null;
  const safeName = path.basename(String(storedName));
  return path.join(getUploadsDir(), safeName);
}

function removeResumeFile(storedName) {
  const fullPath = resolveResumePath(storedName);
  if (!fullPath) return;
  try {
    fs.unlinkSync(fullPath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Failed to remove resume file:', err.message);
    }
  }
}

module.exports = {
  MAX_RESUME_SIZE,
  ALLOWED_RESUME_TYPES,
  getUploadsDir,
  sanitizeOriginalFilename,
  validateResumeUpload,
  saveResumeFile,
  resolveResumePath,
  removeResumeFile,
};
