const {
  getDashboardMetrics,
  getAllStores,
  getAllUsers,
  getAllInvoices,
  deleteStore,
  suspendStore,
  suspendUser,
  deleteUser
} = require('../services/adminService');
const { getAdminSettings, saveAdminSettings } = require('../services/adminSettingsService');

const dashboard = async (req, res) => {
  const metrics = await getDashboardMetrics();
  res.json(metrics);
};

const stores = async (req, res) => {
  const storeList = await getAllStores();
  res.json(storeList);
};

const users = async (req, res) => {
  const userList = await getAllUsers();
  res.json(userList);
};

const invoices = async (req, res) => {
  const invoiceList = await getAllInvoices();
  res.json(invoiceList);
};

const getSettings = async (req, res) => {
  const settings = await getAdminSettings();
  res.json(settings);
};

const updateSettings = async (req, res) => {
  const settings = await saveAdminSettings(req.body || {});
  res.json(settings);
};

const removeStore = async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({ message: 'Store ID is required' });
  }

  const deletionSummary = await deleteStore(id);

  res.json({
    message: `Store and all associated data deleted successfully`,
    summary: deletionSummary
  });
};

const suspendStoreHandler = async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({ message: 'Store ID is required' });
  }

  const store = await suspendStore(id);

  res.json({
    message: 'Store suspended successfully',
    store: {
      _id: store._id || store.id,
      id: store.id || store._id,
      name: store.name,
      status: store.status,
      owner: store.owner
    }
  });
};

const suspendUserHandler = async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({ message: 'User ID is required' });
  }

  const user = await suspendUser(id);

  res.json({
    message: 'User suspended successfully',
    user: {
      _id: user._id || user.id,
      id: user.id || user._id,
      username: user.username,
      email: user.email,
      status: user.status,
      role: user.role
    }
  });
};

const deleteUserHandler = async (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({ message: 'User ID is required' });
  }

  const deletionSummary = await deleteUser(id);

  res.json({
    message: 'User and all associated data deleted successfully',
    summary: deletionSummary
  });
};

module.exports = {
  dashboard,
  stores,
  users,
  invoices,
  getSettings,
  updateSettings,
  removeStore,
  suspendStoreHandler,
  suspendUserHandler,
  deleteUserHandler
};
