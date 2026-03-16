const { validateInvoiceCreate, validateInvoiceUpdate } = require('../validators/invoiceValidator');
const invoiceService = require('../services/invoiceService');
const settingsService = require('../services/settingsService');
const { getStoreFilter, requireStoreId } = require('../utils/storeScope');
const { stripUndefined } = require('../utils/sanitize');
const { generateInvoicePDF, generateInvoicePDFBuffer } = require('../utils/pdfGenerator');
const { sendInvoiceEmail } = require('../utils/mailer');
const { sendInvoiceSMS } = require('../utils/sms');

const list = async (req, res) => {
  const invoices = await invoiceService.listInvoices(getStoreFilter(req));
  res.json(invoices);
};

const getById = async (req, res) => {
  const invoice = await invoiceService.getInvoice(getStoreFilter(req), req.params.id);
  res.json(invoice);
};

const create = async (req, res) => {
  const payload = validateInvoiceCreate(req.body);
  const storeId = requireStoreId(req);
  const settings = await settingsService.getSettings(storeId);
  const invoicePrefix = settings?.billing?.invoicePrefix || '';

  const invoice = await invoiceService.createInvoice({
    storeId,
    payload,
    invoicePrefix
  });

  try {
    const pdfBuffer = await generateInvoicePDFBuffer(invoice, settings);
    await Promise.all([
      sendInvoiceEmail(invoice, pdfBuffer),
      sendInvoiceSMS(invoice)
    ]);
  } catch (notifyErr) {
    console.error('Invoice notification error:', notifyErr.message);
  }

  res.status(201).json(invoice);
};

const update = async (req, res) => {
  const payload = stripUndefined(validateInvoiceUpdate(req.body));
  const storeId = requireStoreId(req);

  const invoice = await invoiceService.updateInvoice({
    storeId,
    filter: getStoreFilter(req),
    id: req.params.id,
    payload
  });

  res.json(invoice);
};

const remove = async (req, res) => {
  await invoiceService.deleteInvoice(getStoreFilter(req), req.params.id);
  res.json({ message: 'Invoice deleted successfully' });
};

const pdf = async (req, res) => {
  const invoice = await invoiceService.getInvoice(getStoreFilter(req), req.params.id);
  const storeId = invoice.store ? String(invoice.store) : requireStoreId(req);
  const settings = await settingsService.getSettings(storeId);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=invoice-${invoice.invoiceNumber}.pdf`);

  generateInvoicePDF(invoice, res, settings);
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  pdf
};
