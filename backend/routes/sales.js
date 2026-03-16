const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireStore = require('../middleware/requireStore');
const checkTrialExpiry = require('../middleware/checkTrialExpiry');
const checkSubscription = require('../middleware/checkSubscription');
const asyncHandler = require('../middleware/asyncHandler');
const salesController = require('../controllers/salesController');

router.use(authMiddleware, requireStore, checkTrialExpiry, checkSubscription);

router.get('/', asyncHandler(salesController.list));
router.get('/:id', asyncHandler(salesController.getById));
router.post('/', asyncHandler(salesController.create));
router.put('/:id', asyncHandler(salesController.update));
router.delete('/:id', asyncHandler(salesController.remove));

module.exports = router;
