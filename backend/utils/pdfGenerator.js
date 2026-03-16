const PDFDocument = require('pdfkit');

const formatMoney = (value = 0, currency = '') => {
  const amount = Number(value || 0).toFixed(2);
  return currency ? `${currency} ${amount}` : amount;
};
const formatDate = (date) => (date ? new Date(date).toLocaleDateString() : '');
const formatPaymentMethod = (method) => {
  const lookup = {
    cash: 'Cash',
    upi: 'UPI',
    card: 'Card'
  };
  return lookup[method] || 'N/A';
};

const formatCustomerType = (type) => {
  const lookup = {
    regular: 'Regular',
    wholesale: 'Wholesaler',
    credit: 'Credit Customer'
  };
  return lookup[type] || 'Regular';
};

const formatValue = (value) => (value ? String(value) : '-');

const derivePaymentStatus = (invoice) => {
  if (invoice.status === 'paid') {
    return 'Paid';
  }
  if (invoice.status === 'overdue') {
    return 'Overdue';
  }
  if (invoice.status === 'pending') {
    return 'Pending';
  }
  if (invoice.dueDate) {
    const due = new Date(invoice.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const total = Number(invoice.total || 0);
    const paid = Number(invoice.paidAmount || 0);
    if (paid < total && due < today) {
      return 'Overdue';
    }
  }
  return 'Pending';
};

const colors = {
  ink: '#2b2b2b',
  muted: '#6b7280',
  gold: '#b9862b',
  green: '#5f7a3d',
  lightGreen: '#f3f5ee',
  lightGold: '#f7f1dc',
  line: '#dedad0',
  pending: '#e7c874',
  pendingBg: '#f8e7b6',
  paid: '#8bbf8a',
  paidBg: '#d9f0dd',
  overdue: '#d08a8a',
  overdueBg: '#f6d6d6'
};

const createDoc = () => new PDFDocument({ size: 'A4', margin: 36, bufferPages: true });

function computeTotals(invoice) {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  let subtotal = 0;
  let gstTotal = 0;

  items.forEach((item) => {
    const quantity = Number(item.quantity || 0);
    const price = Number(item.price || 0);
    const gstRate = Number(item.gstRate || 0);
    const base = quantity * price;
    const gstAmount = (base * gstRate) / 100;
    subtotal += base;
    gstTotal += gstAmount;
  });

  const makingCharge = Number(invoice.makingCharge || 0);
  const grandTotal = subtotal + gstTotal + makingCharge;

  return { items, subtotal, gstTotal, makingCharge, grandTotal };
}

function renderInvoice(doc, invoice, totals, settings) {
  const { items, subtotal, gstTotal, makingCharge, grandTotal } = totals;
  const paymentStatus = derivePaymentStatus(invoice);
  const paidAmount = Number(invoice.paidAmount || 0);
  const amountDue = Math.max(grandTotal - paidAmount, 0);
  const currency = settings?.billing?.currency ? String(settings.billing.currency) : '';
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  const startX = margin;
  const rightColumnWidth = 190;
  const leftColumnWidth = contentWidth - rightColumnWidth - 16;

  const statusStyles = {
    Paid: { bg: colors.paidBg, stroke: colors.paid, text: colors.green },
    Pending: { bg: colors.pendingBg, stroke: colors.pending, text: '#8a5a00' },
    Overdue: { bg: colors.overdueBg, stroke: colors.overdue, text: '#9b3b3b' }
  };

  const uniformGstRate = items.length > 0
    ? items.every((item) => Number(item.gstRate || 0) === Number(items[0].gstRate || 0))
    : false;
  const gstLabel = uniformGstRate
    ? `GST ${Number(items[0].gstRate || 0)}%`
    : 'GST';

  const drawMetaRow = (x, y, label, value) => {
    doc.font('Helvetica').fontSize(9).fillColor(colors.muted).text(label, x, y, { width: rightColumnWidth });
    doc.font('Helvetica-Bold').fontSize(11).fillColor(colors.ink).text(value, x, y + 12, { width: rightColumnWidth });
  };

  const drawSectionLabel = (x, y, label) => {
    doc.roundedRect(x, y, 86, 18, 9).fill(colors.green);
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#ffffff').text(label, x + 12, y + 4, { width: 70 });
  };

  let currentY = margin;

  const company = settings?.company || {};
  const companyName = formatValue(company.name);
  const companyTagline = company.tagline ? String(company.tagline) : '';
  const companyAddress = formatValue(company.address);
  const companyPhone = formatValue(company.phone);
  const companyGst = formatValue(company.gst);

  // ===== HEADER =====
  doc.font('Helvetica-Bold').fontSize(28).fillColor(colors.gold).text(companyName, startX, currentY, { width: leftColumnWidth });
  if (companyTagline) {
    doc.roundedRect(startX, currentY + 34, 160, 20, 10).fill(colors.green);
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#ffffff').text(companyTagline, startX + 12, currentY + 40);
  }

  const storeInfoY = currentY + 70;
  doc.font('Helvetica').fontSize(9).fillColor(colors.ink);
  doc.text(companyAddress, startX, storeInfoY, { width: leftColumnWidth });
  doc.text(`Phone: ${companyPhone}`, startX, storeInfoY + 14, { width: leftColumnWidth });
  doc.text(`GST: ${companyGst}`, startX, storeInfoY + 28, { width: leftColumnWidth });

  const rightX = startX + leftColumnWidth + 16;
  const metaY = currentY + 4;
  drawMetaRow(rightX, metaY, 'Invoice No.', invoice.invoiceNumber || '-');
  drawMetaRow(rightX, metaY + 32, 'Invoice Date', formatDate(invoice.invoiceDate) || '-');
  drawMetaRow(rightX, metaY + 64, 'Due Date', formatDate(invoice.dueDate) || '-');

  const statusStyle = statusStyles[paymentStatus] || statusStyles.Pending;
  const statusBoxY = metaY + 98;
  doc.roundedRect(rightX, statusBoxY, rightColumnWidth, 58, 10).fillAndStroke(statusStyle.bg, statusStyle.stroke);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(statusStyle.text)
    .text(`PAYMENT ${paymentStatus.toUpperCase()}`, rightX + 12, statusBoxY + 10, { width: rightColumnWidth - 24 });
  doc.font('Helvetica').fontSize(9).fillColor(colors.ink);
  if (paymentStatus === 'Paid') {
    doc.text(`Paid On: ${formatDate(invoice.paymentDate) || '-'}`, rightX + 12, statusBoxY + 28, { width: rightColumnWidth - 24 });
  } else {
    doc.text(`Payment Due On: ${formatDate(invoice.dueDate) || '-'}`, rightX + 12, statusBoxY + 28, { width: rightColumnWidth - 24 });
    doc.font('Helvetica-Oblique').fontSize(8).fillColor(colors.muted)
      .text('Please pay on or before the due date.', rightX + 12, statusBoxY + 42, { width: rightColumnWidth - 24 });
  }

  currentY = statusBoxY + 78;

  // ===== BILL TO + STATS =====
  const billToHeight = 84;
  const billToX = startX;
  const billToY = currentY;
  doc.roundedRect(billToX, billToY, leftColumnWidth, billToHeight, 10).fillAndStroke('#ffffff', colors.line);
  drawSectionLabel(billToX + 12, billToY + 10, 'BILL TO');
  doc.font('Helvetica-Bold').fontSize(11).fillColor(colors.ink).text(invoice.customerName || '-', billToX + 12, billToY + 34);
  doc.font('Helvetica').fontSize(9).fillColor(colors.muted).text('Customer Type:', billToX + 12, billToY + 50);
  doc.roundedRect(billToX + 92, billToY + 46, 100, 16, 8).fill(colors.lightGold);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(colors.ink)
    .text(formatCustomerType(invoice.customerType), billToX + 100, billToY + 49, { width: 90 });
  doc.font('Helvetica').fontSize(9).fillColor(colors.muted)
    .text(invoice.customerPhone ? `Phone: ${invoice.customerPhone}` : 'Phone: -', billToX + 12, billToY + 64);
  doc.text(invoice.customerEmail ? `Email: ${invoice.customerEmail}` : 'Email: -', billToX + 170, billToY + 64, {
    width: leftColumnWidth - 180
  });

  const statsX = rightX;
  const statsY = currentY;
  const statsHeight = makingCharge > 0 ? 100 : 84;
  doc.roundedRect(statsX, statsY, rightColumnWidth, statsHeight, 10).fillAndStroke(colors.lightGreen, colors.line);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(colors.ink).text('Invoice Stats', statsX + 12, statsY + 10);
  doc.font('Helvetica').fontSize(9).fillColor(colors.ink)
    .text('Subtotal', statsX + 12, statsY + 28);
  doc.font('Helvetica-Bold').text(formatMoney(subtotal, currency), statsX + 110, statsY + 28, { width: 70, align: 'right' });
  doc.font('Helvetica').text(gstLabel, statsX + 12, statsY + 44);
  doc.font('Helvetica-Bold').text(formatMoney(gstTotal, currency), statsX + 110, statsY + 44, { width: 70, align: 'right' });
  if (makingCharge > 0) {
    doc.font('Helvetica').text('Additional', statsX + 12, statsY + 60);
    doc.font('Helvetica-Bold').text(formatMoney(makingCharge, currency), statsX + 110, statsY + 60, { width: 70, align: 'right' });
  }
  const totalPillY = makingCharge > 0 ? statsY + 74 : statsY + 58;
  doc.roundedRect(statsX + 12, totalPillY, rightColumnWidth - 24, 18, 8).fill(colors.lightGold);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(colors.ink)
    .text('Total Amount', statsX + 18, totalPillY + 3, { width: 90 });
  doc.text(formatMoney(grandTotal, currency), statsX + 110, totalPillY + 3, { width: rightColumnWidth - 30, align: 'right' });

  currentY += billToHeight + 18;

  // ===== ITEMS TABLE =====
  const tableX = startX;
  const tableWidth = contentWidth;
  const headerHeight = 24;
  const rowHeight = 24;
  const columns = [
    { label: '#', width: 28, align: 'left' },
    { label: 'PRODUCT', width: 230, align: 'left' },
    { label: 'QTY', width: 50, align: 'center' },
    { label: 'RATE', width: 70, align: 'right' },
    { label: 'GST', width: 60, align: 'right' },
    { label: 'TOTAL', width: 85, align: 'right' }
  ];

  const drawTableHeader = (y) => {
    doc.rect(tableX, y, tableWidth, headerHeight).fill(colors.lightGreen);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(colors.ink);
    let x = tableX + 6;
    columns.forEach((col) => {
      doc.text(col.label, x, y + 7, { width: col.width - 8, align: col.align, lineBreak: false });
      x += col.width;
    });
  };

  drawTableHeader(currentY);
  let rowY = currentY + headerHeight;

  doc.font('Helvetica').fontSize(9).fillColor(colors.ink);
  items.forEach((item, index) => {
    if (rowY + rowHeight > pageHeight - margin - 140) {
      doc.addPage();
      rowY = margin;
      drawTableHeader(rowY);
      rowY += headerHeight;
    }

    if (index % 2 === 0) {
      doc.rect(tableX, rowY, tableWidth, rowHeight).fill('#ffffff');
    } else {
      doc.rect(tableX, rowY, tableWidth, rowHeight).fill(colors.lightGreen);
    }

    const quantity = Number(item.quantity || 0);
    const price = Number(item.price || 0);
    const gstRate = Number(item.gstRate || 0);
    const baseAmount = price * quantity;
    const gstAmount = (baseAmount * gstRate) / 100;
    const lineTotal = baseAmount + gstAmount;

    const rowValues = [
      String(index + 1),
      item.product?.name || item.name || item.description || 'Item',
      String(quantity),
      formatMoney(price, currency),
      `${gstRate.toFixed(2)}%`,
      formatMoney(lineTotal, currency)
    ];

    let x = tableX + 6;
    rowValues.forEach((value, idx) => {
      doc.fillColor(colors.ink)
        .text(value, x, rowY + 7, {
          width: columns[idx].width - 8,
          align: columns[idx].align,
          lineBreak: false
        });
      x += columns[idx].width;
    });

    rowY += rowHeight;
  });

  const summaryBoxWidth = 190;
  const summaryX = startX + contentWidth - summaryBoxWidth;
  const summaryY = rowY + 10;
  const summaryHeight = makingCharge > 0 ? 80 : 64;
  doc.roundedRect(summaryX, summaryY, summaryBoxWidth, summaryHeight, 10).fillAndStroke(colors.lightGreen, colors.line);
  doc.font('Helvetica').fontSize(9).fillColor(colors.ink);
  doc.text('Subtotal', summaryX + 12, summaryY + 10);
  doc.font('Helvetica-Bold').text(formatMoney(subtotal, currency), summaryX + 100, summaryY + 10, { width: 76, align: 'right' });
  doc.font('Helvetica').text(gstLabel, summaryX + 12, summaryY + 26);
  doc.font('Helvetica-Bold').text(formatMoney(gstTotal, currency), summaryX + 100, summaryY + 26, { width: 76, align: 'right' });
  if (makingCharge > 0) {
    doc.font('Helvetica').text('Additional', summaryX + 12, summaryY + 42);
    doc.font('Helvetica-Bold').text(formatMoney(makingCharge, currency), summaryX + 100, summaryY + 42, { width: 76, align: 'right' });
  }
  const summaryTotalY = makingCharge > 0 ? summaryY + 56 : summaryY + 40;
  doc.roundedRect(summaryX + 10, summaryTotalY, summaryBoxWidth - 20, 18, 8).fill(colors.lightGold);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(colors.ink)
    .text('Total Amount', summaryX + 16, summaryTotalY + 3, { width: 90 });
  doc.text(formatMoney(grandTotal, currency), summaryX + 100, summaryTotalY + 3, { width: 76, align: 'right' });

  const footerY = summaryY + summaryHeight + 26;
  doc.font('Helvetica-Bold').fontSize(11).fillColor(colors.green)
    .text('Thank you for your business!', startX, footerY, { width: contentWidth });
  doc.font('Helvetica').fontSize(9).fillColor(colors.muted)
    .text('Terms: Payment is due by the due date. Please contact us for any questions.', startX, footerY + 16, { width: contentWidth });
  doc.font('Helvetica').fontSize(9).fillColor(colors.muted)
    .text('Authorized Signature', startX + contentWidth - 150, footerY + 36, { width: 150, align: 'right' });
  doc.moveTo(startX + contentWidth - 180, footerY + 32)
    .lineTo(startX + contentWidth, footerY + 32)
    .strokeColor(colors.line)
    .lineWidth(1)
    .stroke();
}

function generateInvoicePDF(invoice, res, settings) {
  const totals = computeTotals(invoice);
  const doc = createDoc();
  doc.pipe(res);
  renderInvoice(doc, invoice, totals, settings);
  doc.end();
}

function generateInvoicePDFBuffer(invoice, settings) {
  return new Promise((resolve, reject) => {
    const totals = computeTotals(invoice);
    const doc = createDoc();
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    renderInvoice(doc, invoice, totals, settings);
    doc.end();
  });
}

module.exports = { generateInvoicePDF, generateInvoicePDFBuffer };
