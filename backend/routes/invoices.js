const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireStore = require('../middleware/requireStore');
const checkStoreApproval = require('../middleware/checkStoreApproval');
const asyncHandler = require('../middleware/asyncHandler');
const invoiceController = require('../controllers/invoiceController');

router.use(authMiddleware, requireStore, checkStoreApproval);

router.get('/', asyncHandler(invoiceController.list));
router.get('/:id', asyncHandler(invoiceController.getById));
router.post('/', asyncHandler(invoiceController.create));
router.put('/:id', asyncHandler(invoiceController.update));
router.delete('/:id', asyncHandler(invoiceController.remove));
router.get('/:id/pdf', asyncHandler(invoiceController.pdf));

module.exports = router;
