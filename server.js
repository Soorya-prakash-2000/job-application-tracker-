require('dotenv').config();

const { initDB } = require('./src/config/db');
const { createApp } = require('./src/app');

function startServer() {
  const port = process.env.PORT || 5000;
  try {
    initDB();
    const app = createApp();
    app.listen(port, () => {
      console.log(`Job Application Tracker running on http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, startServer };
