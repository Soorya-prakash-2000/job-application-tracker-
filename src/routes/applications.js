const express = require('express');
const authMiddleware = require('../middleware/auth');
const applicationController = require('../controllers/applicationController');
const { MAX_RESUME_SIZE } = require('../config/uploads');

const router = express.Router();

// Protect all application routes
router.use(authMiddleware);

router.get('/stats', applicationController.getStats);
router.get('/', applicationController.listApplications);
router.get('/:id', applicationController.getApplication);
router.post('/', applicationController.createApplication);
router.put('/:id', applicationController.updateApplication);
router.delete('/:id', applicationController.deleteApplication);

// Resume upload / download / remove routes
router.post(
  '/:id/resume',
  express.raw({ type: () => true, limit: MAX_RESUME_SIZE }),
  applicationController.uploadResume
);
router.get('/:id/resume', applicationController.downloadResume);
router.delete('/:id/resume', applicationController.deleteResume);

module.exports = router;
