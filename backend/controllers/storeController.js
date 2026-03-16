const Store = require('../models/Store');
const { validateStoreCreate, validateStoreUpdate } = require('../validators/storeValidator');
const { ValidationError, ForbiddenError, NotFoundError } = require('../utils/errors');
const { listStores, getStoreById, createStore, updateStore } = require('../services/storeService');
const { stripUndefined } = require('../utils/sanitize');

const list = async (req, res) => {
  const stores = await listStores({ ownerId: req.user.id, isAdmin: req.user.role === 'admin' });
  res.json(stores);
};

const getById = async (req, res) => {
  const store = await getStoreById(req.params.id);
  if (req.user.role !== 'admin' && String(store.owner) !== String(req.user.id)) {
    throw new ForbiddenError('Access denied');
  }
  res.json(store);
};

const create = async (req, res) => {
  const payload = validateStoreCreate(req.body);
  let ownerId = req.user.id;

  if (req.user.role === 'admin') {
    ownerId = req.body.ownerId || req.user.id;
  }

  if (!ownerId) {
    throw new ValidationError('Owner is required');
  }

  const store = await createStore({ name: payload.name, ownerId, status: payload.status });
  res.status(201).json(store);
};

const update = async (req, res) => {
  const payload = stripUndefined(validateStoreUpdate(req.body));
  const store = await Store.findById(req.params.id);
  if (!store) {
    throw new NotFoundError('Store not found');
  }
  if (req.user.role !== 'admin' && String(store.owner) !== String(req.user.id)) {
    throw new ForbiddenError('Access denied');
  }

  const updated = await updateStore(req.params.id, payload);
  res.json(updated);
};

module.exports = {
  list,
  getById,
  create,
  update
};
