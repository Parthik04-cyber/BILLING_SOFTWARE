const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const checkTrialExpiry = require('../middleware/checkTrialExpiry');
const checkSubscription = require('../middleware/checkSubscription');
const asyncHandler = require('../middleware/asyncHandler');
const storeController = require('../controllers/storeController');

router.use(authMiddleware, checkTrialExpiry, checkSubscription);

router.get('/', asyncHandler(storeController.list));
router.get('/:id', asyncHandler(storeController.getById));
router.post('/', asyncHandler(storeController.create));
router.put('/:id', asyncHandler(storeController.update));

module.exports = router;
