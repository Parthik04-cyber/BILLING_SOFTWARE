const Store = require('../models/Store');
const { NotFoundError } = require('../utils/errors');

const listStores = async ({ ownerId, isAdmin }) => {
  const filter = isAdmin ? {} : { owner: ownerId };
  return Store.find(filter).sort({ createdAt: -1 });
};

const getStoreById = async (storeId) => {
  const store = await Store.findById(storeId);
  if (!store) {
    throw new NotFoundError('Store not found');
  }
  return store;
};

const createStore = async ({ name, ownerId, status }) => {
  const store = new Store({ name, owner: ownerId, status: status || 'active' });
  return store.save();
};

const updateStore = async (storeId, update) => {
  const store = await Store.findByIdAndUpdate(storeId, update, {
    new: true,
    runValidators: true
  });
  if (!store) {
    throw new NotFoundError('Store not found');
  }
  return store;
};

module.exports = {
  listStores,
  getStoreById,
  createStore,
  updateStore
};
