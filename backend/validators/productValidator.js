const { ensureString, ensureNumber } = require('./common');

const validateProductCreate = (payload = {}) => {
  return {
    name: ensureString(payload.name, 'Product name', { required: true }),
    description: ensureString(payload.description, 'Description'),
    sku: ensureString(payload.sku, 'SKU'),
    imageUrl: ensureString(payload.imageUrl, 'Image URL'),
    quantity: ensureNumber(payload.quantity, 'Quantity', { min: 0 }),
    price: ensureNumber(payload.price, 'Price', { required: true, min: 0 }),
    unit: ensureString(payload.unit, 'Unit', { required: true }),
    category: ensureString(payload.category, 'Category'),
    gstRate: ensureNumber(payload.gstRate, 'GST rate', { min: 0, max: 100 })
  };
};

const validateProductUpdate = (payload = {}) => {
  return {
    name: ensureString(payload.name, 'Product name'),
    description: ensureString(payload.description, 'Description'),
    sku: ensureString(payload.sku, 'SKU'),
    imageUrl: ensureString(payload.imageUrl, 'Image URL'),
    quantity: ensureNumber(payload.quantity, 'Quantity', { min: 0 }),
    price: ensureNumber(payload.price, 'Price', { min: 0 }),
    unit: ensureString(payload.unit, 'Unit'),
    category: ensureString(payload.category, 'Category'),
    gstRate: ensureNumber(payload.gstRate, 'GST rate', { min: 0, max: 100 })
  };
};

module.exports = {
  validateProductCreate,
  validateProductUpdate
};
