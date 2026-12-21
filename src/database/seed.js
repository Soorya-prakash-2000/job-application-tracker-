const User = require('../models/User');
const JobApplication = require('../models/JobApplication');

const DEMO_USER = {
  name: 'Demo Applicant',
  email: 'demo@example.com',
  password: 'password123',
};

const SAMPLE_APPLICATIONS = [
  {
    company: 'CloudScale Labs',
    position: 'Backend Node.js Engineer',
    status: 'Interview',
    jobType: 'Remote',
    location: 'Remote',
    salary: '$125k - $140k',
    appliedDate: '2026-12-01',
    jobUrl: 'https://example.com/jobs/cloudscale-backend',
    notes: 'Technical screen scheduled with engineering lead.',
  },
  {
    company: 'PixelCraft Studio',
    position: 'Full Stack Developer',
    status: 'Applied',
    jobType: 'Full-time',
    location: 'Bengaluru',
    salary: '₹18 LPA',
    appliedDate: '2026-12-04',
    jobUrl: 'https://example.com/jobs/pixelcraft-fullstack',
    notes: 'Applied via company careers page.',
  },
  {
    company: 'FinPulse Systems',
    position: 'Software Engineer',
    status: 'Selected',
    jobType: 'Full-time',
    location: 'Pune',
    salary: '₹22 LPA',
    appliedDate: '2026-11-20',
    jobUrl: 'https://example.com/jobs/finpulse-swe',
    notes: 'Received offer letter after final round.',
  },
  {
    company: 'OrbitAI',
    position: 'Junior JavaScript Engineer',
    status: 'Rejected',
    jobType: 'Remote',
    location: 'Remote',
    salary: '$95k',
    appliedDate: '2026-11-15',
    jobUrl: '',
    notes: 'Role filled internally.',
  },
  {
    company: 'DataBridge Corp',
    position: 'Express & SQLite Developer',
    status: 'Applied',
    jobType: 'Contract',
    location: 'Chennai',
    salary: '₹14 LPA',
    appliedDate: '2026-12-08',
    jobUrl: '',
    notes: 'Referred by former colleague.',
  },
  {
    company: 'BrightWave Tech',
    position: 'Backend Engineering Intern',
    status: 'Interview',
    jobType: 'Internship',
    location: 'Hyderabad',
    salary: '₹35k / month',
    appliedDate: '2026-12-10',
    jobUrl: 'https://example.com/jobs/brightwave-intern',
    notes: 'Completed take-home assignment.',
  },
];

/**
 * Seed a demo user and sample job applications if they do not already exist.
 */
async function runSeed() {
  let userRow = User.findByEmail(DEMO_USER.email);
  let createdUser = false;

  if (!userRow) {
    const created = await User.create(DEMO_USER);
    userRow = User.findByEmail(created.email);
    createdUser = true;
  }

  const existingApps = JobApplication.findByUser({ userId: userRow.id });
  let insertedApplications = 0;

  if (existingApps.length === 0) {
    for (const sample of SAMPLE_APPLICATIONS) {
      JobApplication.create({
        ...sample,
        userId: userRow.id,
      });
      insertedApplications += 1;
    }
  }

  return {
    userEmail: DEMO_USER.email,
    userPassword: DEMO_USER.password,
    createdUser,
    insertedApplications,
    totalApplications: existingApps.length + insertedApplications,
  };
}

if (require.main === module) {
  require('dotenv').config();
  const { initDB, closeDB } = require('../config/db');
  (async () => {
    try {
      initDB();
      const result = await runSeed();
      console.log(
        `Seed complete: user ${result.userEmail} (${result.createdUser ? 'created' : 'already existed'}), ` +
          `inserted ${result.insertedApplications} sample applications (total for demo user: ${result.totalApplications}).`
      );
      console.log(`Demo login -> Email: ${result.userEmail} | Password: ${result.userPassword}`);
    } catch (err) {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    } finally {
      closeDB();
    }
  })();
}

module.exports = { runSeed, DEMO_USER, SAMPLE_APPLICATIONS };
