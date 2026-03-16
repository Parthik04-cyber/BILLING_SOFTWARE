const { validateCustomerCreate, validateCustomerUpdate } = require('../validators/customerValidator');
const customerService = require('../services/customerService');
const { getStoreFilter, requireStoreId } = require('../utils/storeScope');
const { stripUndefined } = require('../utils/sanitize');

const list = async (req, res) => {
  const customers = await customerService.listCustomers(getStoreFilter(req));
  res.json(customers);
};

const getById = async (req, res) => {
  const customer = await customerService.getCustomer(getStoreFilter(req), req.params.id);
  res.json(customer);
};

const create = async (req, res) => {
  const payload = validateCustomerCreate(req.body);
  const storeId = requireStoreId(req);

  const customer = await customerService.createCustomer({
    ...payload,
    store: storeId
  });
  res.status(201).json(customer);
};

const update = async (req, res) => {
  const payload = stripUndefined(validateCustomerUpdate(req.body));
  const customer = await customerService.updateCustomer(getStoreFilter(req), req.params.id, payload);
  res.json(customer);
};

const remove = async (req, res) => {
  await customerService.deleteCustomer(getStoreFilter(req), req.params.id);
  res.json({ message: 'Customer deleted successfully' });
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove
};
