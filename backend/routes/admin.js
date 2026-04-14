const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const asyncHandler = require('../middleware/asyncHandler');
const adminController = require('../controllers/adminController');
const subscriptionRequestsController = require('../controllers/adminSubscriptionRequestsController');

router.use(authMiddleware, requireRole('admin'));

router.get('/dashboard', asyncHandler(adminController.dashboard));
router.get('/stores', asyncHandler(adminController.stores));
router.get('/users', asyncHandler(adminController.users));
router.get('/invoices', asyncHandler(adminController.invoices));
router.get('/settings', asyncHandler(adminController.getSettings));
router.put('/settings', asyncHandler(adminController.updateSettings));
router.delete('/stores/:id', asyncHandler(adminController.removeStore));
router.patch('/stores/:id/suspend', asyncHandler(adminController.suspendStoreHandler));
router.patch('/users/:id/suspend', asyncHandler(adminController.suspendUserHandler));
router.delete('/users/:id', asyncHandler(adminController.deleteUserHandler));

// Backward-compatible routes used by frontend AdminSubscriptionRequests page.
router.get('/subscription-requests', asyncHandler(subscriptionRequestsController.listRequests));
router.patch('/subscription-requests/:id/mark-paid', asyncHandler(subscriptionRequestsController.markPaid));
router.patch('/subscription-requests/:id/approve', asyncHandler(subscriptionRequestsController.approveRequest));
router.patch('/subscription-requests/:id/reject', asyncHandler(subscriptionRequestsController.rejectRequest));

module.exports = router;
