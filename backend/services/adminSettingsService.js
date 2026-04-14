const fs = require('fs/promises');
const path = require('path');

const SETTINGS_DIR = path.join(__dirname, '..', '.data');
const SETTINGS_FILE = path.join(SETTINGS_DIR, 'admin-settings.json');

const defaultSettings = {
  platformName: 'Krishna Billing',
  supportEmail: 'support@krishnabilling.com',
  contactNumber: '+91 1234567890',
  defaultCurrency: '₹',
  gstPercentage: '18',
  upiEnabled: true,
  cardPaymentEnabled: true,
  minimumAmount: '100',
  maximumAmount: '100000',
  paymentGateway: 'razorpay',
  trialDays: '14',
  autoRenewal: true,
  cancellationAllowed: true,
  sessionTimeout: '30',
  passwordExpiry: '90',
  twoFactorEnabled: false,
  maintenanceMode: false,
  maintenanceMessage: 'We are currently undergoing maintenance',
  logLevel: 'info'
};

const safeMerge = (payload = {}) => {
  const merged = { ...defaultSettings };
  for (const key of Object.keys(defaultSettings)) {
    if (payload[key] !== undefined) {
      merged[key] = payload[key];
    }
  }
  return merged;
};

const getAdminSettings = async () => {
  try {
    const raw = await fs.readFile(SETTINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return safeMerge(parsed);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { ...defaultSettings };
    }
    throw error;
  }
};

const saveAdminSettings = async (payload = {}) => {
  const nextSettings = safeMerge(payload);
  await fs.mkdir(SETTINGS_DIR, { recursive: true });
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(nextSettings, null, 2), 'utf8');
  return nextSettings;
};

module.exports = {
  getAdminSettings,
  saveAdminSettings
};
