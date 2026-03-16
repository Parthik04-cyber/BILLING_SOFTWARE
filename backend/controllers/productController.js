const { validateProductCreate, validateProductUpdate } = require('../validators/productValidator');
const productService = require('../services/productService');
const { getStoreFilter, requireStoreId } = require('../utils/storeScope');
const { stripUndefined } = require('../utils/sanitize');

const list = async (req, res) => {
  const products = await productService.listProducts(getStoreFilter(req));
  res.json(products);
};

const getById = async (req, res) => {
  const product = await productService.getProduct(getStoreFilter(req), req.params.id);
  res.json(product);
};

const create = async (req, res) => {
  const payload = validateProductCreate(req.body);
  const storeId = requireStoreId(req);

  const product = await productService.createProduct({
    ...payload,
    store: storeId
  });
  res.status(201).json(product);
};

const update = async (req, res) => {
  const payload = stripUndefined(validateProductUpdate(req.body));
  const product = await productService.updateProduct(getStoreFilter(req), req.params.id, payload);
  res.json(product);
};

const remove = async (req, res) => {
  await productService.deleteProduct(getStoreFilter(req), req.params.id);
  res.json({ message: 'Product deleted successfully' });
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove
};
