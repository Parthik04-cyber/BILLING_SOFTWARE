const { ensureString, ensureNumber, ensureEnum, ensureEmail } = require('./common');

const validateSettingsUpdate = (payload = {}) => {
  const company = payload.company || {};
  const billing = payload.billing || {};
  const preferences = payload.preferences || {};

  return {
    company: {
      name: ensureString(company.name, 'Company name'),
      tagline: ensureString(company.tagline, 'Company tagline'),
      phone: ensureString(company.phone, 'Company phone'),
      email: ensureEmail(company.email, 'Company email'),
      address: ensureString(company.address, 'Company address'),
      gst: ensureString(company.gst, 'Company GST')
    },
    billing: {
      gstRate: ensureNumber(billing.gstRate, 'GST rate', { min: 0, max: 100 }),
      invoicePrefix: ensureString(billing.invoicePrefix, 'Invoice prefix'),
      paymentMethod: ensureEnum(billing.paymentMethod, 'Payment method', ['cash', 'upi', 'card']),
      currency: ensureString(billing.currency, 'Currency')
    },
    preferences: {
      theme: ensureEnum(preferences.theme, 'Theme', ['light', 'dark']),
      dateFormat: ensureString(preferences.dateFormat, 'Date format'),
      language: ensureString(preferences.language, 'Language')
    }
  };
};

module.exports = {
  validateSettingsUpdate
};
