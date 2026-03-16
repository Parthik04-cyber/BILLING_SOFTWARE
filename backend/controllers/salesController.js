const { validateSalesCreate, validateSalesUpdate } = require('../validators/salesValidator');
const salesService = require('../services/salesService');
const Invoice = require('../models/Invoice');
const { getStoreFilter, requireStoreId } = require('../utils/storeScope');
const { ValidationError } = require('../utils/errors');
const { stripUndefined } = require('../utils/sanitize');

const list = async (req, res) => {
  const sales = await salesService.listSales(getStoreFilter(req));
  res.json(sales);
};

const getById = async (req, res) => {
  const sale = await salesService.getSale(getStoreFilter(req), req.params.id);
  res.json(sale);
};

const create = async (req, res) => {
  const payload = validateSalesCreate(req.body);
  const storeId = requireStoreId(req);

  if (payload.invoice) {
    const invoice = await Invoice.findOne({ _id: payload.invoice, store: storeId });
    if (!invoice) {
      throw new ValidationError('Invoice not found for this store');
    }
  }

  const sale = await salesService.createSale({
    ...payload,
    store: storeId
  });

  res.status(201).json(sale);
};

const update = async (req, res) => {
  const payload = stripUndefined(validateSalesUpdate(req.body));
  const sale = await salesService.updateSale(getStoreFilter(req), req.params.id, payload);
  res.json(sale);
};

const remove = async (req, res) => {
  await salesService.deleteSale(getStoreFilter(req), req.params.id);
  res.json({ message: 'Sale deleted successfully' });
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove
};
