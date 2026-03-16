const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

router.post('/register', asyncHandler(authController.register));
router.post('/login', asyncHandler(authController.login));
router.post('/subscription/free-trial', authMiddleware, asyncHandler(authController.activateFreeTrial));
router.post('/switch-store', authMiddleware, asyncHandler(authController.switchStore));
router.post('/change-password', authMiddleware, asyncHandler(authController.changePassword));

// Password reset flow endpoints (OTP-based)
router.post('/forgot-password', asyncHandler(authController.forgotPassword));
router.post('/verify-otp', asyncHandler(authController.verifyOTP));
router.post('/reset-password-with-otp', asyncHandler(authController.resetPasswordWithOTP));
router.get('/otp-status', asyncHandler(authController.getOTPStatus));
router.post('/reset-password', asyncHandler(authController.resetPassword)); // Deprecated

// Subscription payment completion endpoint (for paid plans after registration)
router.post('/subscription-payment/complete', authMiddleware, asyncHandler(authController.completeSubscriptionPayment));

module.exports = router;
