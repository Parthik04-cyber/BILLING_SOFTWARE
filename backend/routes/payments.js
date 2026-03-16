const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireStore = require('../middleware/requireStore');
const checkTrialExpiry = require('../middleware/checkTrialExpiry');
const checkSubscription = require('../middleware/checkSubscription');
const asyncHandler = require('../middleware/asyncHandler');
const paymentController = require('../controllers/paymentController');

// Manual payment submission route (no trial/subscription checks since they're activating)
router.post('/submit-manual', 
  authMiddleware, 
  requireStore, 
  asyncHandler(async (req, res) => {
    const manualPaymentService = require('../services/manualPaymentService');
    const result = await manualPaymentService.submitManualPayment({
      transactionId: req.body.transactionId,
      amount: req.body.amount,
      plan: req.body.plan,
      ownerEmail: req.body.ownerEmail,
      storeName: req.body.storeName,
      storeId: req.storeId,
      request: req
    });
    res.status(201).json(result);
  })
);

router.use(authMiddleware, requireStore, checkTrialExpiry, checkSubscription);

// Invoice payment routes
router.get('/', asyncHandler(paymentController.list));
router.get('/:id', asyncHandler(paymentController.getById));
router.post('/', asyncHandler(paymentController.create));
router.put('/:id', asyncHandler(paymentController.update));
router.delete('/:id', asyncHandler(paymentController.remove));

// Subscription payment completion endpoint
router.post('/subscription/complete', asyncHandler(paymentController.completeSubscriptionPayment));

module.exports = router;
