const Sales = require('../models/Sales');
const { NotFoundError } = require('../utils/errors');

const listSales = async (filter) => {
  return Sales.find(filter).sort({ saleDate: -1 });
};

const getSale = async (filter, id) => {
  const sale = await Sales.findOne({ ...filter, _id: id });
  if (!sale) {
    throw new NotFoundError('Sale not found');
  }
  return sale;
};

const createSale = async (data) => {
  const sale = new Sales(data);
  return sale.save();
};

const updateSale = async (filter, id, update) => {
  const sale = await Sales.findOneAndUpdate({ ...filter, _id: id }, update, {
    new: true,
    runValidators: true
  });
  if (!sale) {
    throw new NotFoundError('Sale not found');
  }
  return sale;
};

const deleteSale = async (filter, id) => {
  const sale = await Sales.findOneAndDelete({ ...filter, _id: id });
  if (!sale) {
    throw new NotFoundError('Sale not found');
  }
  return sale;
};

const upsertSaleForInvoice = async ({ storeId, invoiceId, amount, saleDate }) => {
  return Sales.findOneAndUpdate(
    { store: storeId, invoice: invoiceId },
    {
      $set: {
        amount,
        saleDate: saleDate || new Date()
      }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
};

module.exports = {
  listSales,
  getSale,
  createSale,
  updateSale,
  deleteSale,
  upsertSaleForInvoice
};
