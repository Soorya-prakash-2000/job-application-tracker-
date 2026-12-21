const path = require('path');
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const applicationRoutes = require('./routes/applications');

/**
 * Create and configure the Express application instance.
 */
function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', database: 'sqlite', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/applications', applicationRoutes);

  // Serve Bootstrap assets locally and static frontend files
  const rootDir = path.join(__dirname, '..');
  const publicDir = path.join(rootDir, 'public');
  app.use(
    '/vendor/bootstrap',
    express.static(path.join(rootDir, 'node_modules', 'bootstrap', 'dist'))
  );
  app.use(express.static(publicDir));

  // SPA fallback for non-API routes
  app.get(/^\/(?!api\/).*/, (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  // Global error handler
  app.use((err, req, res, next) => {
    console.error('Server Error:', err);
    return res.status(err.status || 500).json({
      message: err.message || 'Internal server error.',
    });
  });

  return app;
}

module.exports = { createApp };
