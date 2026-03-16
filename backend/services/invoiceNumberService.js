const { supabase, executeQuery } = require('../config/supabase');

const getNextInvoiceNumber = async (storeId, prefix = '') => {
  const safePrefix = String(prefix || '');
  const rows = await executeQuery(() =>
    supabase
      .from('invoices')
      .select('invoice_number')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(500)
  );

  const maxSeq = (rows || []).reduce((max, row) => {
    const value = String(row.invoice_number || '');
    if (safePrefix && !value.startsWith(safePrefix)) {
      return max;
    }
    const numericPart = safePrefix ? value.slice(safePrefix.length) : value;
    const seq = Number.parseInt(numericPart, 10);
    if (Number.isNaN(seq)) {
      return max;
    }
    return Math.max(max, seq);
  }, 0);

  const padLength = Number(process.env.INVOICE_NUMBER_PAD || 5);
  const padded = String(maxSeq + 1).padStart(padLength, '0');
  return `${safePrefix}${padded}`;
};

module.exports = {
  getNextInvoiceNumber
};
