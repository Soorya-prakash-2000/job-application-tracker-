const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';
const tempUploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'job-tracker-resumes-'));
process.env.RESUME_UPLOAD_DIR = tempUploadsDir;

const { initDB, getDB, closeDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const { runMigrations } = require('../src/database/migrator');
const { runSeed, SAMPLE_APPLICATIONS } = require('../src/database/seed');

test('Job Application Tracker API & SQLite end-to-end suite', async (t) => {
  initDB(':memory:');
  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, () => resolve(srv));
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    closeDB();
    fs.rmSync(tempUploadsDir, { recursive: true, force: true });
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  let authToken = '';
  let secondUserToken = '';
  let createdAppId = null;

  await t.test('GET /api/health returns ok with sqlite database', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'sqlite');
  });

  await t.test('Frontend static HTML and JS assets are served', async () => {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /Job Application Tracker/);

    const jsRes = await fetch(`${baseUrl}/js/app.js`);
    assert.equal(jsRes.status, 200);

    const bsCssRes = await fetch(`${baseUrl}/vendor/bootstrap/css/bootstrap.min.css`);
    assert.equal(bsCssRes.status, 200);

    const bsJsRes = await fetch(`${baseUrl}/vendor/bootstrap/js/bootstrap.bundle.min.js`);
    assert.equal(bsJsRes.status, 200);
  });

  await t.test('Protected routes reject unauthenticated requests', async () => {
    const res = await fetch(`${baseUrl}/api/applications`);
    assert.equal(res.status, 401);
  });

  await t.test('User registration hashes password in SQLite and returns JWT', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Applicant',
        email: 'alice@example.com',
        password: 'password123',
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.ok(body.token);
    assert.equal(body.user.email, 'alice@example.com');
    assert.equal(typeof body.user.id, 'number');

    const storedRow = getDB()
      .prepare('SELECT email, password FROM users WHERE email = ?')
      .get('alice@example.com');
    assert.ok(storedRow);
    assert.notEqual(storedRow.password, 'password123');
    authToken = body.token;
  });

  await t.test('Duplicate registration returns 409', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        password: 'password123',
      }),
    });
    assert.equal(res.status, 409);
  });

  await t.test('User can login and fetch /api/auth/me', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.ok(loginBody.token);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.name, 'Alice Applicant');
  });

  await t.test('Create, list, search, filter, sort, update, and stats in SQLite', async () => {
    const create1 = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        company: 'Acme Cloud',
        position: 'Backend Engineer',
        status: 'Applied',
        location: 'Remote',
        salary: '$120k',
        appliedDate: '2026-12-01',
      }),
    });
    assert.equal(create1.status, 201);
    const body1 = await create1.json();
    createdAppId = body1.application.id;
    assert.equal(typeof createdAppId, 'number');

    const create2 = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        company: 'Nimbus AI',
        position: 'Full Stack Developer',
        status: 'Interview',
        location: 'Bengaluru',
        appliedDate: '2026-12-05',
      }),
    });
    assert.equal(create2.status, 201);

    const create3 = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        company: 'Vertex_Labs',
        position: 'Node.js Developer',
        status: 'Selected',
        appliedDate: '2026-12-10',
      }),
    });
    assert.equal(create3.status, 201);

    // Search by company (case-insensitive)
    const searchRes = await fetch(`${baseUrl}/api/applications?search=nimbus`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(searchRes.status, 200);
    const searchBody = await searchRes.json();
    assert.equal(searchBody.total, 1);
    assert.equal(searchBody.applications[0].company, 'Nimbus AI');

    // Search with SQL wildcard character '_' should match literally
    const wildcardRes = await fetch(`${baseUrl}/api/applications?search=_Labs`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(wildcardRes.status, 200);
    const wildcardBody = await wildcardRes.json();
    assert.equal(wildcardBody.total, 1);
    assert.equal(wildcardBody.applications[0].company, 'Vertex_Labs');

    // Filter by status
    const filterRes = await fetch(`${baseUrl}/api/applications?status=Selected`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(filterRes.status, 200);
    const filterBody = await filterRes.json();
    assert.equal(filterBody.total, 1);
    assert.equal(filterBody.applications[0].company, 'Vertex_Labs');

    // Sort by company name
    const sortRes = await fetch(`${baseUrl}/api/applications?sort=company`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(sortRes.status, 200);
    const sortBody = await sortRes.json();
    assert.deepEqual(
      sortBody.applications.map((a) => a.company),
      ['Acme Cloud', 'Nimbus AI', 'Vertex_Labs']
    );

    // Update status and notes
    const updateRes = await fetch(`${baseUrl}/api/applications/${createdAppId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        status: 'Rejected',
        notes: 'Completed screening',
      }),
    });
    assert.equal(updateRes.status, 200);
    const updateBody = await updateRes.json();
    assert.equal(updateBody.application.status, 'Rejected');
    assert.equal(updateBody.application.notes, 'Completed screening');

    // Verify stats
    const statsRes = await fetch(`${baseUrl}/api/applications/stats`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(statsRes.status, 200);
    const stats = await statsRes.json();
    assert.equal(stats.total, 3);
    assert.equal(stats.applied, 0);
    assert.equal(stats.interview, 1);
    assert.equal(stats.selected, 1);
    assert.equal(stats.rejected, 1);
    assert.equal(stats.responseRate, 100);
  });

  await t.test('Users cannot access or modify another user applications', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob Other',
        email: 'bob@example.com',
        password: 'password123',
      }),
    });
    const regBody = await regRes.json();
    secondUserToken = regBody.token;

    const getRes = await fetch(`${baseUrl}/api/applications/${createdAppId}`, {
      headers: { Authorization: `Bearer ${secondUserToken}` },
    });
    assert.equal(getRes.status, 404);

    const delRes = await fetch(`${baseUrl}/api/applications/${createdAppId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${secondUserToken}` },
    });
    assert.equal(delRes.status, 404);
  });

  await t.test('Upload, download, replace, validate, isolate, and delete PDF/Word resumes', async () => {
    const fakePdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from('Sample PDF resume content')]);
    const fakeDocx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('Sample DOCX content')]);
    const fakeDoc = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), Buffer.from('Sample DOC content')]);

    // Reject unsupported extension
    const badExtRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'text/plain',
        'X-Resume-Filename': encodeURIComponent('notes.txt'),
      },
      body: Buffer.from('plain text'),
    });
    assert.equal(badExtRes.status, 400);

    // Reject spoofed PDF bytes
    const spoofRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/pdf',
        'X-Resume-Filename': encodeURIComponent('fake.pdf'),
      },
      body: Buffer.from('not actually a pdf'),
    });
    assert.equal(spoofRes.status, 400);

    // Upload valid PDF resume
    const uploadPdfRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/pdf',
        'X-Resume-Filename': encodeURIComponent('Alice Resume.pdf'),
      },
      body: fakePdf,
    });
    assert.equal(uploadPdfRes.status, 200);
    const pdfBody = await uploadPdfRes.json();
    assert.equal(pdfBody.application.resume.originalName, 'Alice Resume.pdf');
    assert.equal(pdfBody.application.resume.mimeType, 'application/pdf');
    assert.equal(pdfBody.application.resume.size, fakePdf.length);
    assert.equal(pdfBody.application.resume.storedName, undefined);

    // Download PDF and verify bytes + headers
    const downloadPdfRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(downloadPdfRes.status, 200);
    assert.equal(downloadPdfRes.headers.get('content-type'), 'application/pdf');
    assert.match(downloadPdfRes.headers.get('content-disposition'), /attachment;/);
    assert.equal(downloadPdfRes.headers.get('x-content-type-options'), 'nosniff');
    const downloadedPdf = Buffer.from(await downloadPdfRes.arrayBuffer());
    assert.deepEqual(downloadedPdf, fakePdf);

    // Inline preview (?inline=1) returns Content-Disposition: inline
    const previewPdfRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume?inline=1`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(previewPdfRes.status, 200);
    assert.equal(previewPdfRes.headers.get('content-type'), 'application/pdf');
    assert.match(previewPdfRes.headers.get('content-disposition'), /inline;/);

    // Another user cannot download or delete the resume
    const otherDownloadRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      headers: { Authorization: `Bearer ${secondUserToken}` },
    });
    assert.equal(otherDownloadRes.status, 404);
    const otherDeleteRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${secondUserToken}` },
    });
    assert.equal(otherDeleteRes.status, 404);

    // Replace PDF with DOCX and verify old file is cleaned up
    const filesBeforeReplace = fs.readdirSync(tempUploadsDir);
    assert.equal(filesBeforeReplace.length, 1);

    const uploadDocxRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'X-Resume-Filename': encodeURIComponent('Alice_Resume.docx'),
      },
      body: fakeDocx,
    });
    assert.equal(uploadDocxRes.status, 200);
    const filesAfterReplace = fs.readdirSync(tempUploadsDir);
    assert.equal(filesAfterReplace.length, 1);
    assert.notEqual(filesAfterReplace[0], filesBeforeReplace[0]);

    const downloadDocxRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(downloadDocxRes.status, 200);
    assert.equal(
      downloadDocxRes.headers.get('content-type'),
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    assert.deepEqual(Buffer.from(await downloadDocxRes.arrayBuffer()), fakeDocx);

    // Remove resume metadata & file
    const removeResumeRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(removeResumeRes.status, 200);
    const removedBody = await removeResumeRes.json();
    assert.equal(removedBody.application.resume, null);
    assert.equal(fs.readdirSync(tempUploadsDir).length, 0);

    // Upload PDF with leading whitespace (allowed by PDF spec within first 1024 bytes)
    const paddedPdf = Buffer.concat([Buffer.from('  \n%PDF-1.7\n'), Buffer.from('Padded PDF content')]);
    const paddedPdfRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/pdf',
        'X-Resume-Filename': encodeURIComponent('Padded_Resume.pdf'),
      },
      body: paddedPdf,
    });
    assert.equal(paddedPdfRes.status, 200);

    // Upload RTF saved with .doc extension
    const rtfDoc = Buffer.from('{\\rtf1\\ansi Sample RTF Word resume}');
    const rtfDocRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/msword',
        'X-Resume-Filename': encodeURIComponent('Word_Resume.doc'),
      },
      body: rtfDoc,
    });
    assert.equal(rtfDocRes.status, 200);

    // Upload DOC, then verify deleting the application cleans up its resume file
    const uploadDocRes = await fetch(`${baseUrl}/api/applications/${createdAppId}/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/msword',
        'X-Resume-Filename': encodeURIComponent('Alice_Resume.doc'),
      },
      body: fakeDoc,
    });
    assert.equal(uploadDocRes.status, 200);
    assert.equal(fs.readdirSync(tempUploadsDir).length, 1);
  });

  await t.test('Delete application removes record from SQLite, deletes resume file, and updates stats', async () => {
    const delRes = await fetch(`${baseUrl}/api/applications/${createdAppId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(fs.readdirSync(tempUploadsDir).length, 0);

    const statsRes = await fetch(`${baseUrl}/api/applications/stats`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const stats = await statsRes.json();
    assert.equal(stats.total, 2);
    assert.equal(stats.rejected, 0);
  });

  await t.test('Migrations are tracked in schema_migrations and skipped when re-run', async () => {
    const rows = getDB().prepare('SELECT name FROM schema_migrations').all();
    assert.deepEqual(
      rows.map((r) => r.name),
      ['001_initial_schema.sql', '002_add_resume_columns.sql']
    );

    const rerun = runMigrations(getDB());
    assert.deepEqual(rerun.applied, []);
    assert.deepEqual(rerun.skipped, ['001_initial_schema.sql', '002_add_resume_columns.sql']);
  });

  await t.test('Seed script inserts demo user & sample applications idempotently', async () => {
    const first = await runSeed();
    assert.equal(first.createdUser, true);
    assert.equal(first.insertedApplications, SAMPLE_APPLICATIONS.length);

    const second = await runSeed();
    assert.equal(second.createdUser, false);
    assert.equal(second.insertedApplications, 0);
    assert.equal(second.totalApplications, SAMPLE_APPLICATIONS.length);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: first.userEmail,
        password: first.userPassword,
      }),
    });
    assert.equal(loginRes.status, 200);
  });
});
