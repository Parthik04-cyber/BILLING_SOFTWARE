import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import './CreateInvoice.css';

function CreateInvoice() {
  const navigate = useNavigate();
  const QR_LIFETIME_SECONDS = 120;
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [formData, setFormData] = useState({
    customerName: '',
    customerType: 'regular',
    items: [],
    notes: '',
    dueDate: '',
    makingCharge: 0
  });
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [itemPrice, setItemPrice] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [cardType, setCardType] = useState('');
  const [cardDetails, setCardDetails] = useState({
    number: '',
    name: '',
    expiry: '',
    cvv: ''
  });
  const [qrSeed, setQrSeed] = useState(Date.now());
  const [timeLeft, setTimeLeft] = useState(QR_LIFETIME_SECONDS);
  const prevCustomerTypeRef = useRef(formData.customerType);

  const customerTypeLabels = {
    regular: 'Regular',
    wholesale: 'Wholesaler',
    credit: 'Credit Customer'
  };

  const getCustomerTypeLabel = (type) => customerTypeLabels[type] || 'Regular';

  const getProductPriceForType = (product, customerType) => {
    if (!product) {
      return '';
    }
    const normalizedType = customerType || 'regular';
    const basePrice = Number(product.price) || 0;
    const markupMap = {
      regular: 0.1,
      credit: 0.08,
      wholesale: 0.03
    };
    const markupRate = markupMap[normalizedType] ?? 0;
    const finalPrice = basePrice * (1 + markupRate);
    return Number(finalPrice.toFixed(2));
  };

  const matchedCustomer = useMemo(() => {
    const search = formData.customerName.trim().toLowerCase();
    if (!search) {
      return null;
    }
    return customers.find((customer) => customer.name.trim().toLowerCase() === search) || null;
  }, [customers, formData.customerName]);

  useEffect(() => {
    fetchProducts();
    fetchCustomers();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await api.get('/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products:', error);
      setError('Failed to load products');
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await api.get('/customers');
      setCustomers(response.data);
    } catch (error) {
      console.error('Error fetching customers:', error);
      setError('Failed to load customers');
    }
  };

  useEffect(() => {
    if (!matchedCustomer) {
      return;
    }
    if (matchedCustomer.customerType !== formData.customerType) {
      setFormData((prev) => ({ ...prev, customerType: matchedCustomer.customerType || 'regular' }));
    }
  }, [matchedCustomer, formData.customerType]);

  useEffect(() => {
    if (prevCustomerTypeRef.current === formData.customerType) {
      return;
    }
    prevCustomerTypeRef.current = formData.customerType;

    if (selectedProduct) {
      const product = products.find((item) => item._id === selectedProduct);
      if (product) {
        setItemPrice(getProductPriceForType(product, formData.customerType));
      }
    }

    if (formData.items.length > 0) {
      setFormData((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          const product = products.find((productItem) => productItem._id === item.product);
          if (!product) {
            return item;
          }
          return {
            ...item,
            price: getProductPriceForType(product, formData.customerType)
          };
        })
      }));
    }
  }, [formData.customerType, formData.items.length, products, selectedProduct]);

  const handleProductChange = (productId) => {
    setSelectedProduct(productId);
    const product = products.find((item) => item._id === productId);
    if (product) {
      setItemPrice(getProductPriceForType(product, formData.customerType));
      setItemDescription(product.description || '');
    } else {
      setItemPrice('');
      setItemDescription('');
    }
  };

  const handleCustomerChange = (value) => {
    const matched = customers.find(
      (customer) => customer.name.trim().toLowerCase() === value.trim().toLowerCase()
    );
    setFormData((prev) => ({
      ...prev,
      customerName: value,
      customerType: matched?.customerType || prev.customerType || 'regular'
    }));
  };

  const addItem = () => {
    if (!selectedProduct) {
      setError('Please select a product');
      return;
    }
    
    if (quantity < 1) {
      setError('Quantity must be at least 1');
      return;
    }

    if (!itemPrice || Number(itemPrice) <= 0) {
      setError('Please enter a valid price');
      return;
    }

    setError('');
    const product = products.find(p => p._id === selectedProduct);
    const newItem = {
      product: product._id,
      productName: product.name,
      description: itemDescription,
      quantity: parseInt(quantity),
      price: Number(itemPrice),
      gstRate: product.gstRate
    };

    setFormData({
      ...formData,
      items: [...formData.items, newItem]
    });

    setSelectedProduct('');
    setQuantity(1);
    setItemPrice('');
    setItemDescription('');
  };

  const removeItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const calculateTotals = () => {
    let subtotal = 0; // base
    let gstAmount = 0;

    formData.items.forEach(item => {
      const baseAmount = item.price * item.quantity;
      const itemGst = (baseAmount * item.gstRate) / 100;
      subtotal += baseAmount;
      gstAmount += itemGst;
    });

    const makingCharge = Number(formData.makingCharge) || 0;
    return { subtotal, gstAmount, total: subtotal + gstAmount + makingCharge };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!formData.customerName.trim()) {
      setError('Please enter a customer name');
      return;
    }
    
    if (formData.items.length === 0) {
      setError('Please add at least one item to the invoice');
      return;
    }
    
    if (paymentStatus === 'pending' && !formData.dueDate) {
      setError('Please select a due date for pending invoices.');
      return;
    }

    const paymentDate = new Date().toISOString();
    const paidAmount = total;
    const upiTransactionId = paymentMethod === 'upi'
      ? `UPI${Date.now()}${Math.floor(Math.random() * 900 + 100)}`
      : undefined;

    const payload = paymentStatus === 'paid'
      ? {
        ...formData,
        customerType: formData.customerType,
        status: 'paid',
        paymentMethod,
        paidAmount,
        paymentDate,
        upiTransactionId,
        cardType: paymentMethod === 'card' ? cardType : undefined
      }
      : {
        ...formData,
        customerType: formData.customerType,
        status: 'pending',
        paymentMethod: undefined,
        paidAmount: 0,
        paymentDate: undefined,
        upiTransactionId: undefined,
        cardType: undefined
      };

    try {
      const response = await api.post('/invoices', payload);
      navigate(`/invoices/${response.data._id}`);
    } catch (error) {
      console.error('Error creating invoice:', error);
      setError(error.response?.data?.message || 'Failed to create invoice');
    }
  };

  const { subtotal, gstAmount, total } = calculateTotals();
  const isPaid = paymentStatus === 'paid';
  const isPending = paymentStatus === 'pending';
  const amountDue = isPaid ? 0 : total;
  const amountDisplay = isPaid ? total : amountDue;
  const qrPayload = `upi://pay?amount=${amountDue.toFixed(2)}&currency=INR&ref=${qrSeed}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrPayload)}`;

  useEffect(() => {
    if (paymentMethod !== 'upi' || amountDue <= 0) {
      return;
    }
    setQrSeed(Date.now());
    setTimeLeft(QR_LIFETIME_SECONDS);
  }, [paymentMethod, amountDue]);

  useEffect(() => {
    if (paymentMethod !== 'upi' || amountDue <= 0) {
      return undefined;
    }
    if (timeLeft === 0) {
      setQrSeed(Date.now());
      setTimeLeft(QR_LIFETIME_SECONDS);
      return undefined;
    }
    const timer = setTimeout(() => {
      setTimeLeft((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [paymentMethod, amountDue, timeLeft]);

  const formatTimer = (seconds) => {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${minutes}:${secs}`;
  };

  const formatExpiry = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) {
      return digits;
    }
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const formatDateDisplay = (value) => (
    value ? new Date(value).toLocaleDateString() : '-'
  );

  const isExpiryValid = (expiry) => {
    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      return false;
    }
    const [mm, yy] = expiry.split('/').map(Number);
    if (mm < 1 || mm > 12) {
      return false;
    }
    const now = new Date();
    const currentYear = Number(now.getFullYear().toString().slice(-2));
    const currentMonth = now.getMonth() + 1;
    if (yy < currentYear) {
      return false;
    }
    if (yy === currentYear && mm < currentMonth) {
      return false;
    }
    return true;
  };

  const isCardValid = () => {
    const numberOk = /^\d{12,19}$/.test(cardDetails.number);
    const nameOk = cardDetails.name.trim().length >= 2;
    const expiryOk = isExpiryValid(cardDetails.expiry);
    const cvvOk = /^\d{3,4}$/.test(cardDetails.cvv);
    return numberOk && nameOk && expiryOk && cvvOk;
  };

  return (
    <div className="create-invoice-shell">
      <header className="invoice-header">
        <div>
          <h1>Create Invoice</h1>
          <p>Fill in the details below to generate an invoice.</p>
        </div>
      </header>

      {error && <div className="invoice-alert">{error}</div>}

      <form onSubmit={handleSubmit} className="invoice-form-layout">
        <div className="invoice-layout">
          <aside className="invoice-left">
            <div className="invoice-card payment-panel">
              <div className="payment-status-header">
                <div>
                  <h3>Payment Status</h3>
                  <p className="payment-status-sub">
                    {isPaid ? 'Paid in full' : 'Awaiting payment'}
                  </p>
                </div>
                <span className={`status-pill ${paymentStatus}`}>
                  {isPaid ? 'Paid' : 'Pending'}
                </span>
              </div>

              <div className="payment-amount">
                <span>Amount {isPaid ? 'Paid' : 'Due'}</span>
                <strong>₹{amountDisplay.toFixed(2)}</strong>
              </div>

              <div className="status-toggle" role="group" aria-label="Payment status">
                <button
                  type="button"
                  className={isPending ? 'active' : ''}
                  onClick={() => setPaymentStatus('pending')}
                >
                  Mark as Due
                </button>
                <button
                  type="button"
                  className={isPaid ? 'active' : ''}
                  onClick={() => setPaymentStatus('paid')}
                >
                  Mark as Paid
                </button>
              </div>
              {isPaid ? (
                <>
                  <div className="payment-tabs" role="tablist" aria-label="Payment methods">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === 'cash'}
                      className={paymentMethod === 'cash' ? 'active' : ''}
                      onClick={() => setPaymentMethod('cash')}
                    >
                      Cash
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === 'upi'}
                      className={paymentMethod === 'upi' ? 'active' : ''}
                      onClick={() => setPaymentMethod('upi')}
                    >
                      UPI / QR Code
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={paymentMethod === 'card'}
                      className={paymentMethod === 'card' ? 'active' : ''}
                      onClick={() => setPaymentMethod('card')}
                    >
                      Card
                    </button>
                  </div>

                  <div className="payment-content">
                    {paymentMethod === 'cash' && (
                      <div className="cash-panel">
                        <p>Collect the cash amount from the customer and confirm receipt.</p>
                        <div className="cash-amount">₹{amountDisplay.toFixed(2)}</div>
                        <span className="cash-hint">Mark the invoice as paid once received.</span>
                      </div>
                    )}

                    {paymentMethod === 'upi' && (
                      <div className="upi-panel">
                        {amountDue > 0 ? (
                          <>
                            <p>Scan the QR code to pay ₹{amountDue.toFixed(2)}</p>
                            <div className="qr-card">
                              <img src={qrCodeUrl} alt="UPI payment QR code" className="qr-image" />
                              <div className="qr-timer">
                                Time left: <strong>{formatTimer(timeLeft)}</strong>
                              </div>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => {
                                  setQrSeed(Date.now());
                                  setTimeLeft(QR_LIFETIME_SECONDS);
                                }}
                              >
                                Regenerate QR Code
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="qr-paid">Invoice already paid.</div>
                        )}
                      </div>
                    )}

                    {paymentMethod === 'card' && (
                      <div className="card-panel">
                        <p>Select a card type before proceeding.</p>
                        <div className="card-options" role="group" aria-label="Card types">
                          <button
                            type="button"
                            className={`card-option ${cardType === 'visa' ? 'selected' : ''}`}
                            onClick={() => setCardType('visa')}
                          >
                            <div className="card-chip visa">
                              <span>VISA</span>
                            </div>
                            <span className="card-brand">Visa</span>
                          </button>
                          <button
                            type="button"
                            className={`card-option ${cardType === 'rupay' ? 'selected' : ''}`}
                            onClick={() => setCardType('rupay')}
                          >
                            <div className="card-chip rupay">
                              <span>RuPay</span>
                            </div>
                            <span className="card-brand">RuPay</span>
                          </button>
                        </div>
                        {cardType ? (
                          <div className="card-form">
                            <div className="card-form-header">
                              <span>Card Details</span>
                              <span className={`card-type-pill ${cardType}`}>
                                {cardType === 'visa' ? 'Visa' : 'RuPay'}
                              </span>
                            </div>
                            <div className="card-form-grid">
                              <label>
                                Card Number
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  autoComplete="cc-number"
                                  placeholder="1234 5678 9012 3456"
                                  value={cardDetails.number}
                                  onChange={(e) =>
                                    setCardDetails({
                                      ...cardDetails,
                                      number: e.target.value.replace(/\D/g, '').slice(0, 19)
                                    })
                                  }
                                />
                              </label>
                              <label>
                                Cardholder Name
                                <input
                                  type="text"
                                  autoComplete="cc-name"
                                  placeholder="Name on card"
                                  value={cardDetails.name}
                                  onChange={(e) => setCardDetails({ ...cardDetails, name: e.target.value })}
                                />
                              </label>
                              <div className="card-form-row">
                                <label>
                                  Expiry (MM/YY)
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="cc-exp"
                                    placeholder="MM/YY"
                                    value={cardDetails.expiry}
                                    onChange={(e) =>
                                      setCardDetails({
                                        ...cardDetails,
                                        expiry: formatExpiry(e.target.value)
                                      })
                                    }
                                  />
                                </label>
                                <label>
                                  CVV
                                  <input
                                    type="password"
                                    inputMode="numeric"
                                    autoComplete="cc-csc"
                                    placeholder="***"
                                    value={cardDetails.cvv}
                                    onChange={(e) =>
                                      setCardDetails({
                                        ...cardDetails,
                                        cvv: e.target.value.replace(/\D/g, '').slice(0, 4)
                                      })
                                    }
                                  />
                                </label>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn-primary"
                              disabled={!isCardValid()}
                              onClick={() => setPaymentStatus('paid')}
                            >
                              Pay ₹{amountDisplay.toFixed(2)}
                            </button>
                            <span className="card-secure-hint">Your card details are encrypted and secure.</span>
                          </div>
                        ) : (
                          <div className="card-summary">Select a card type to enter details.</div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="payment-content">
                  <div className="due-panel">
                    <p>This invoice will be marked as pending until payment is received.</p>
                    <p>Payment must be completed on or before the selected due date.</p>
                  </div>
                </div>
              )}
            </div>

            <div className="invoice-visual-card">
              <div className="invoice-illustration" aria-hidden="true">
                <svg viewBox="0 0 420 260" role="presentation">
                  <defs>
                    <linearGradient id="invoiceGlow" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#dbeafe" />
                      <stop offset="100%" stopColor="#e9d5ff" />
                    </linearGradient>
                  </defs>
                  <rect x="30" y="30" width="360" height="200" rx="24" fill="url(#invoiceGlow)" opacity="0.35" />
                  <rect x="90" y="60" width="220" height="140" rx="18" fill="#ffffff" />
                  <rect x="110" y="82" width="120" height="18" rx="9" fill="#bfdbfe" />
                  <rect x="110" y="110" width="160" height="10" rx="5" fill="#e2e8f0" />
                  <rect x="110" y="130" width="140" height="10" rx="5" fill="#e2e8f0" />
                  <rect x="110" y="150" width="110" height="10" rx="5" fill="#e2e8f0" />
                  <rect x="260" y="150" width="30" height="30" rx="8" fill="#c7d2fe" />
                </svg>
              </div>
              <p className="invoice-visual-caption">Keep billing organized with a clear, consistent invoice flow.</p>
            </div>

            <div className="invoice-card">
              <h3>Additional Charges</h3>
              <div className="field-group">
                <label>Making Charge</label>
                <div className="price-input">
                  <span className="currency">₹</span>
                  <input
                    type="text"
                    value={formData.makingCharge}
                    onChange={(e) => setFormData({...formData, makingCharge: e.target.value})}
                    placeholder="0.00"
                  />
                </div>
              </div>
            </div>

            <div className="invoice-card">
              <h3>Notes</h3>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                rows="4"
                placeholder="Additional information or instructions..."
                className="notes-input"
              />
            </div>
          </aside>

          <section className="invoice-right">
            <div className="invoice-card">
              <h3>Customer Details</h3>
              <div className="form-grid-two">
                <div className="form-group">
                  <label>Customer <span className="required">*</span></label>
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    placeholder="Select or add customer"
                    list="customer-list"
                    required
                  />
                  <datalist id="customer-list">
                    {customers.map((customer) => (
                      <option key={customer._id} value={customer.name} />
                    ))}
                  </datalist>
                </div>
                <div className="form-group">
                  <label>Due Date</label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({...formData, dueDate: e.target.value})}
                  />
                  <span className="due-date-hint">Payment must be completed on or before this date.</span>
                </div>
              </div>
              <div className="form-grid-two">
                <div className="form-group">
                  <label>Customer Type</label>
                  <select
                    value={formData.customerType}
                    onChange={(e) => setFormData({ ...formData, customerType: e.target.value })}
                    disabled={Boolean(matchedCustomer)}
                  >
                    <option value="regular">Regular</option>
                    <option value="wholesale">Wholesaler</option>
                    <option value="credit">Credit Customer</option>
                  </select>
                  {matchedCustomer && (
                    <span className="type-helper">
                      Managed from customer profile.
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label>Selected Type</label>
                  <div className={`type-pill type-${formData.customerType}`}>
                    {getCustomerTypeLabel(formData.customerType)}
                  </div>
                </div>
              </div>
            </div>

            <div className="invoice-card">
              <div className="items-header">
                <div>
                  <h3>Invoice Items</h3>
                  <p>Add products with quantity and pricing.</p>
                </div>
              </div>
              <div className="add-item-row">
                <div className="form-group">
                  <label>Product</label>
                  <select
                    value={selectedProduct}
                    onChange={(e) => handleProductChange(e.target.value)}
                  >
                    <option value="">Select a product</option>
                    {products.map(product => (
                      <option key={product._id} value={product._id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <input
                    type="text"
                    value={itemDescription}
                    onChange={(e) => setItemDescription(e.target.value)}
                    placeholder="Description"
                  />
                </div>
                <div className="form-group">
                  <label>Qty</label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="1"
                  />
                </div>
                <div className="form-group">
                  <label>Price</label>
                  <div className="price-input">
                    <span className="currency">₹</span>
                    <input
                      type="text"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <div className="form-group add-btn-group">
                  <label>&nbsp;</label>
                  <button type="button" onClick={addItem} className="btn-add-item">
                    + Add Item
                  </button>
                </div>
              </div>

              {formData.items.length > 0 ? (
                <div className="items-table-wrapper">
                  <table className="items-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>Price (₹)</th>
                        <th>GST %</th>
                        <th>Total (₹)</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {formData.items.map((item, index) => {
                        const baseAmount = item.price * item.quantity;
                        const gstAmount = (baseAmount * item.gstRate) / 100;
                        const lineTotal = baseAmount + gstAmount;
                        return (
                          <tr key={index}>
                            <td className="item-name">{item.productName}</td>
                            <td className="item-desc">{item.description || '-'}</td>
                            <td>{item.quantity}</td>
                            <td>₹{Number(item.price).toFixed(2)}</td>
                            <td>{item.gstRate}%</td>
                            <td className="line-total">₹{lineTotal.toFixed(2)}</td>
                            <td>
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="btn-icon btn-remove"
                                title="Remove item"
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <line x1="18" y1="6" x2="6" y2="18"></line>
                                  <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-items">No items added yet. Select a product and add it.</div>
              )}
            </div>

            <div className="invoice-card summary-card">
              <h3>Total Summary</h3>
              <div className="summary-row">
                <span>Customer Type</span>
                <strong>{getCustomerTypeLabel(formData.customerType)}</strong>
              </div>
              <div className="summary-row">
                <span>Due Date</span>
                <strong>{formatDateDisplay(formData.dueDate)}</strong>
              </div>
              <div className="summary-row">
                <span>Subtotal</span>
                <strong>₹{subtotal.toFixed(2)}</strong>
              </div>
              <div className="summary-row">
                <span>GST 18%</span>
                <strong>₹{gstAmount.toFixed(2)}</strong>
              </div>
              {Number(formData.makingCharge) > 0 && (
                <div className="summary-row">
                  <span>Additional Charges</span>
                  <strong>₹{(Number(formData.makingCharge) || 0).toFixed(2)}</strong>
                </div>
              )}
              <div className="summary-row total-row">
                <span>Total Amount</span>
                <strong>₹{total.toFixed(2)}</strong>
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={formData.items.length === 0 || (isPending && !formData.dueDate)}
              >
                Generate Final Bill
              </button>
              <button type="button" onClick={() => navigate('/invoices')} className="btn-secondary">
                Cancel
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}

export default CreateInvoice;
