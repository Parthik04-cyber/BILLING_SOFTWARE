const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireStore = require('../middleware/requireStore');
const checkStoreApproval = require('../middleware/checkStoreApproval');
const asyncHandler = require('../middleware/asyncHandler');
const customerController = require('../controllers/customerController');

router.use(authMiddleware, requireStore, checkStoreApproval);

router.get('/', asyncHandler(customerController.list));
router.get('/:id', asyncHandler(customerController.getById));
router.post('/', asyncHandler(customerController.create));
router.put('/:id', asyncHandler(customerController.update));
router.delete('/:id', asyncHandler(customerController.remove));

module.exports = router;
