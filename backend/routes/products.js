const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireStore = require('../middleware/requireStore');
const checkStoreApproval = require('../middleware/checkStoreApproval');
const asyncHandler = require('../middleware/asyncHandler');
const productController = require('../controllers/productController');

router.use(authMiddleware, requireStore, checkStoreApproval);

router.get('/', asyncHandler(productController.list));
router.get('/:id', asyncHandler(productController.getById));
router.post('/', asyncHandler(productController.create));
router.put('/:id', asyncHandler(productController.update));
router.delete('/:id', asyncHandler(productController.remove));

module.exports = router;
