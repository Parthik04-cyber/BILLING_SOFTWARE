const express = require('express');
const router = express.Router();
const asyncHandler = require('../middleware/asyncHandler');
const verifyApprovalToken = require('../middleware/verifyApprovalToken');
const adminApprovalController = require('../controllers/adminApprovalController');

// Email clients open links with GET, but we also support POST for API clients.
router.get('/approve-store', verifyApprovalToken, asyncHandler(adminApprovalController.approveStoreRegistration));
router.post('/approve-store', verifyApprovalToken, asyncHandler(adminApprovalController.approveStoreRegistration));
router.get('/reject-store', verifyApprovalToken, asyncHandler(adminApprovalController.rejectStoreRegistration));
router.post('/reject-store', verifyApprovalToken, asyncHandler(adminApprovalController.rejectStoreRegistration));

// Payment approval routes (manual payment verification workflow)
router.get('/approve-payment', verifyApprovalToken, asyncHandler(adminApprovalController.approvePaymentVerification));
router.post('/approve-payment', verifyApprovalToken, asyncHandler(adminApprovalController.approvePaymentVerification));
router.get('/reject-payment', verifyApprovalToken, asyncHandler(adminApprovalController.rejectPaymentVerification));
router.post('/reject-payment', verifyApprovalToken, asyncHandler(adminApprovalController.rejectPaymentVerification));

module.exports = router;
