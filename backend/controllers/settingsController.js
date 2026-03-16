const { validateSettingsUpdate } = require('../validators/settingsValidator');
const settingsService = require('../services/settingsService');
const { requireStoreId } = require('../utils/storeScope');
const { stripUndefined } = require('../utils/sanitize');

const getMe = async (req, res) => {
  const storeId = requireStoreId(req);
  const settings = await settingsService.getSettings(storeId);
  res.json(settings);
};

const updateMe = async (req, res) => {
  const storeId = requireStoreId(req);
  const payload = stripUndefined(validateSettingsUpdate(req.body));
  const settings = await settingsService.updateSettings(storeId, payload);
  res.json(settings);
};

module.exports = {
  getMe,
  updateMe
};
