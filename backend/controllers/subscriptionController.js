const Subscription = require('../models/Subscription');
const SubscriptionRequest = require('../models/SubscriptionRequest');
const User = require('../models/User');
const Store = require('../models/Store');
const { ValidationError, NotFoundError } = require('../utils/errors');
const { validateSubscriptionActivation } = require('../validators/subscriptionValidator');

const TRIAL_DURATION_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_DAYS = 30;
const YEAR_DAYS = 365;

const PRICING = {
  medium: { monthly: 1, yearly: 12 },
  pro: { monthly: 3, yearly: 36 }
};

const buildSubscriptionPayload = ({ planType, billingCycle, startDate }) => {
  const start = startDate || new Date();
  let endDate = null;

  if (planType === 'free') {
    endDate = new Date(start.getTime() + TRIAL_DURATION_MS);
  } else if (billingCycle === 'monthly') {
    endDate = new Date(start.getTime() + MONTH_DAYS * DAY_MS);
  } else {
    endDate = new Date(start.getTime() + YEAR_DAYS * DAY_MS);
  }

  return {
    planType,
    billingCycle,
    startDate: start,
    endDate,
    status: 'active'
  };
};

const serializeSubscription = (subscription) => {
  if (!subscription) return null;
  return {
    id: subscription._id,
    planType: subscription.planType,
    billingCycle: subscription.billingCycle,
    startDate: subscription.startDate,
    endDate: subscription.endDate,
    status: subscription.status
  };
};

const serializeRequest = (request) => {
  if (!request) return null;
  return {
    id: request._id,
    userId: request.userId,
    planType: request.planType,
    billingCycle: request.billingCycle,
    amount: request.amount,
    paymentStatus: request.paymentStatus,
    approvalStatus: request.approvalStatus,
    requestDate: request.requestDate,
    paymentConfirmedAt: request.paymentConfirmedAt,
    approvedAt: request.approvedAt
  };
};

const getCurrent = async (req, res) => {
  if (req.user?.role === 'admin') {
    return res.json({ subscription: null });
  }

  let subscription = await Subscription.findOne({ userId: req.user.id });

  if (!subscription) {
    const payload = buildSubscriptionPayload({ planType: 'free', billingCycle: 'monthly' });
    subscription = await Subscription.create({ userId: req.user.id, ...payload });
  }

  // Only auto-expire FREE trial subscriptions based on endDate
  // Paid subscriptions (medium/pro) should NOT be auto-expired
  if (subscription.planType === 'free' && subscription.status === 'active' && subscription.endDate <= new Date()) {
    subscription.status = 'expired';
    await subscription.save();
  }

  return res.json({ subscription: serializeSubscription(subscription) });
};

const activate = async (req, res) => {
  if (req.user?.role === 'admin') {
    throw new ValidationError('Admin accounts do not require subscriptions');
  }

  const { planType, billingCycle } = validateSubscriptionActivation(req.body || {});
  const payload = buildSubscriptionPayload({ planType, billingCycle, startDate: new Date() });

  let subscription = await Subscription.findOne({ userId: req.user.id });

  if (!subscription) {
    subscription = await Subscription.create({ userId: req.user.id, ...payload });
  } else {
    subscription.planType = payload.planType;
    subscription.billingCycle = payload.billingCycle;
    subscription.startDate = payload.startDate;
    subscription.endDate = payload.endDate;
    subscription.status = payload.status;
    await subscription.save();
  }

  return res.json({ subscription: serializeSubscription(subscription) });
};

const requestSubscription = async (req, res) => {
  if (req.user?.role === 'admin') {
    throw new ValidationError('Admin accounts do not require subscriptions');
  }

  const { planType, billingCycle } = validateSubscriptionActivation(req.body || {});
  const amount = PRICING[planType]?.[billingCycle];

  if (!amount) {
    throw new ValidationError('Invalid plan or billing cycle');
  }

  const existingPending = await SubscriptionRequest.findOne({
    userId: req.user.id,
    approvalStatus: 'pending',
    paymentStatus: 'pending'
  });

  if (existingPending) {
    existingPending.planType = planType;
    existingPending.billingCycle = billingCycle;
    existingPending.amount = amount;
    existingPending.requestDate = new Date();
    await existingPending.save();
    return res.status(201).json({ request: serializeRequest(existingPending) });
  }

  const request = await SubscriptionRequest.create({
    userId: req.user.id,
    planType,
    billingCycle,
    amount,
    paymentStatus: 'pending',
    approvalStatus: 'pending'
  });

  return res.status(201).json({ request: serializeRequest(request) });
};

const getMyRequest = async (req, res) => {
  if (req.user?.role === 'admin') {
    return res.json({ request: null });
  }

  const request = await SubscriptionRequest.findOne({ userId: req.user.id }).sort({ createdAt: -1 });
  return res.json({ request: serializeRequest(request) });
};

const listRequests = async (req, res) => {
  const requests = await SubscriptionRequest.find()
    .populate('userId', 'username email')
    .sort({ createdAt: -1 });

  const payload = requests.map((request) => ({
    ...serializeRequest(request),
    user: request.userId ? {
      id: request.userId._id,
      username: request.userId.username,
      email: request.userId.email
    } : null
  }));

  return res.json(payload);
};

const markPaid = async (req, res) => {
  const request = await SubscriptionRequest.findById(req.params.id);
  if (!request) {
    throw new NotFoundError('Subscription request not found');
  }

  request.paymentStatus = 'paid';
  request.paymentConfirmedAt = new Date();
  request.reviewedBy = req.user.id;
  await request.save();

  return res.json({ request: serializeRequest(request) });
};

const approveRequest = async (req, res) => {
  const request = await SubscriptionRequest.findById(req.params.id);
  if (!request) {
    throw new NotFoundError('Subscription request not found');
  }

  if (request.paymentStatus !== 'paid') {
    throw new ValidationError('Payment must be verified before approval');
  }

  request.approvalStatus = 'approved';
  request.approvedAt = new Date();
  request.reviewedBy = req.user.id;
  await request.save();

  // Build subscription payload
  const payload = buildSubscriptionPayload({
    planType: request.planType,
    billingCycle: request.billingCycle,
    startDate: new Date()
  });

  // Create or update subscription
  let subscription = await Subscription.findOne({ userId: request.userId });
  if (!subscription) {
    subscription = await Subscription.create({ userId: request.userId, ...payload });
  } else {
    subscription.planType = payload.planType;
    subscription.billingCycle = payload.billingCycle;
    subscription.startDate = payload.startDate;
    subscription.endDate = payload.endDate;
    subscription.status = payload.status;
    await subscription.save();
  }

  // Create a store for the user if they don't have one
  const user = await User.findById(request.userId);
  let store = await Store.findOne({ owner: request.userId });
  
  if (!store) {
    const storeName = `${user.username}'s Store`;
    store = await Store.create({
      name: storeName,
      owner: request.userId,
      status: 'active'
    });
  }

  // Clear trial restriction when upgrading from free to paid plan
  if (request.planType !== 'free') {
    if (user && user.trialStartTime) {
      user.trialStartTime = null;
      await user.save();
    }
  }

  return res.json({
    request: serializeRequest(request),
    subscription: serializeSubscription(subscription),
    store: {
      _id: store._id,
      name: store.name,
      owner: store.owner,
      status: store.status
    }
  });
};

const rejectRequest = async (req, res) => {
  const request = await SubscriptionRequest.findById(req.params.id);
  if (!request) {
    throw new NotFoundError('Subscription request not found');
  }

  // Permanently delete the subscription request
  await SubscriptionRequest.deleteOne({ _id: req.params.id });

  return res.json({ 
    message: 'Subscription request rejected and deleted',
    requestId: req.params.id
  });
};

module.exports = {
  getCurrent,
  activate,
  requestSubscription,
  getMyRequest,
  listRequests,
  markPaid,
  approveRequest,
  rejectRequest,
  buildSubscriptionPayload,
  serializeSubscription
};
