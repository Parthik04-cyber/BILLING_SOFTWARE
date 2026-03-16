const twilioSid = process.env.TWILIO_ACCOUNT_SID;
const twilioToken = process.env.TWILIO_AUTH_TOKEN;
const twilioFrom = process.env.TWILIO_FROM_NUMBER;
const baseUrl = process.env.PUBLIC_INVOICE_BASE_URL;

let twilioClient;
if (twilioSid && twilioToken) {
  // Lazy require to avoid crashing if not installed
  const twilio = require('twilio');
  twilioClient = twilio(twilioSid, twilioToken);
}

function buildMessage(invoice) {
  const parts = [
    `Invoice ${invoice.invoiceNumber}`,
    `Total: ₹${Number(invoice.total || 0).toFixed(2)}`
  ];
  if (invoice.dueDate) {
    parts.push(`Due: ${new Date(invoice.dueDate).toLocaleDateString()}`);
  }
  if (baseUrl) {
    parts.push(`PDF: ${baseUrl}/api/invoices/${invoice._id}/pdf`);
  } else {
    parts.push('Your invoice PDF has been generated.');
  }
  return parts.join('\n');
}

async function sendInvoiceSMS(invoice) {
  if (!invoice?.customerPhone) {
    console.warn('sendInvoiceSMS skipped: customerPhone missing');
    return;
  }
  if (!twilioClient || !twilioFrom) {
    console.warn('sendInvoiceSMS skipped: Twilio not configured');
    return;
  }

  const body = buildMessage(invoice);
  try {
    await twilioClient.messages.create({
      from: twilioFrom,
      to: invoice.customerPhone,
      body
    });
  } catch (err) {
    console.error('sendInvoiceSMS failed:', err.message);
  }
}

module.exports = { sendInvoiceSMS };
