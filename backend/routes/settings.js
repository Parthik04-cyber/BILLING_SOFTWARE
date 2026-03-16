const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireStore = require('../middleware/requireStore');
const checkTrialExpiry = require('../middleware/checkTrialExpiry');
const checkSubscription = require('../middleware/checkSubscription');
const asyncHandler = require('../middleware/asyncHandler');
const settingsController = require('../controllers/settingsController');

router.use(authMiddleware, requireStore, checkTrialExpiry, checkSubscription);

router.get('/me', asyncHandler(settingsController.getMe));
router.put('/me', asyncHandler(settingsController.updateMe));

module.exports = router;
