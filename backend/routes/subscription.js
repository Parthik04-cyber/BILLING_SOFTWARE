const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const subscriptionController = require('../controllers/subscriptionController');

router.use(authMiddleware);

router.get('/current', asyncHandler(subscriptionController.getCurrent));
router.post('/activate', asyncHandler(subscriptionController.activate));
router.post('/request', asyncHandler(subscriptionController.requestSubscription));
router.get('/request', asyncHandler(subscriptionController.getMyRequest));

module.exports = router;
