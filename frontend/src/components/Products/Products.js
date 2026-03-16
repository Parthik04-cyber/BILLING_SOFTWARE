import React, { useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import './Products.css';

function Products() {
  const LOW_STOCK_THRESHOLD = 5;
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    description: '',
    price: '',
    quantity: '',
    unit: 'piece',
    gstRate: 18,
    imageUrl: ''
  });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanSupport, setScanSupport] = useState({ camera: false, detector: false });
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanFrameRef = useRef(null);
  const scanActiveRef = useRef(false);
  const zxingReaderRef = useRef(null);
  const zxingControlsRef = useRef(null);
  const skuInputRef = useRef(null);

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    const hasCamera = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasDetector = 'BarcodeDetector' in window;
    setScanSupport({ camera: hasCamera, detector: hasDetector || hasCamera });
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, formData);
      } else {
        await api.post('/products', formData);
      }
      fetchProducts();
      resetForm();
    } catch (error) {
      console.error('Error saving product:', error);
      setError(error.response?.data?.message || 'Failed to save product');
    }
  };

  const handleEdit = (product) => {
    setFormData({
      name: product.name,
      sku: product.sku || '',
      description: product.description,
      price: product.price,
      quantity: product.quantity ?? 0,
      unit: product.unit,
      gstRate: product.gstRate,
      imageUrl: product.imageUrl || ''
    });
    setEditingId(product._id);
    setImagePreview(product.imageUrl || '');
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        await api.delete(`/products/${id}`);
        fetchProducts();
      } catch (error) {
        console.error('Error deleting product:', error);
      }
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      sku: '',
      description: '',
      price: '',
      quantity: '',
      unit: 'piece',
      gstRate: 18,
      imageUrl: ''
    });
    setImagePreview('');
    setEditingId(null);
  };

  const handleImageChange = (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const previewUrl = String(reader.result || '');
      setImagePreview(previewUrl);
      setFormData((prev) => ({ ...prev, imageUrl: previewUrl }));
      if (editingId) {
        setProducts((prev) =>
          prev.map((product) =>
            product._id === editingId
              ? { ...product, imageUrl: previewUrl }
              : product
          )
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const stopScan = () => {
    scanActiveRef.current = false;
    if (scanFrameRef.current) {
      cancelAnimationFrame(scanFrameRef.current);
    }
    if (zxingControlsRef.current) {
      zxingControlsRef.current.stop();
      zxingControlsRef.current = null;
    }
    if (zxingReaderRef.current && typeof zxingReaderRef.current.reset === 'function') {
      zxingReaderRef.current.reset();
    }
    zxingReaderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    streamRef.current = null;
    setIsScanning(false);
  };

  const startScan = async () => {
    setScanError('');

    if (!scanSupport.camera) {
      setScanError('Camera access is not supported in this browser or device.');
      return;
    }

    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setScanError('Camera access requires HTTPS or localhost. Open the app over HTTPS to scan.');
      return;
    }

    setIsScanning(true);
    scanActiveRef.current = true;

    await new Promise((resolve) => requestAnimationFrame(resolve));

    if (!videoRef.current) {
      setScanError('Unable to start the camera preview.');
      stopScan();
      return;
    }

    try {
      if ('BarcodeDetector' in window) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const preferredFormats = ['ean_13', 'ean_8', 'code_128', 'qr_code'];
        let formatsToUse = preferredFormats;

        if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
          const supportedFormats = await window.BarcodeDetector.getSupportedFormats();
          formatsToUse = preferredFormats.filter((format) => supportedFormats.includes(format));
        }

        if (formatsToUse.length === 0) {
          setScanError('Barcode scanning is not supported for available formats on this device.');
          stopScan();
          return;
        }

        const detector = new window.BarcodeDetector({ formats: formatsToUse });

        const scanFrame = async () => {
          if (!videoRef.current || !scanActiveRef.current) {
            return;
          }
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0) {
              const value = barcodes[0].rawValue;
              setFormData((prev) => ({ ...prev, sku: value }));
              stopScan();
              return;
            }
          } catch (err) {
            setScanError('Unable to read barcode. Try again.');
            stopScan();
            return;
          }
          scanFrameRef.current = requestAnimationFrame(scanFrame);
        };

        scanFrameRef.current = requestAnimationFrame(scanFrame);
        return;
      }

      const { BrowserMultiFormatReader, NotFoundException } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      zxingReaderRef.current = reader;
      zxingControlsRef.current = await reader.decodeFromVideoDevice(
        null,
        videoRef.current,
        (result, err) => {
          if (result?.getText) {
            const value = result.getText();
            setFormData((prev) => ({ ...prev, sku: value }));
            stopScan();
            return;
          }
          if (err && !(err instanceof NotFoundException)) {
            setScanError('Unable to read barcode. Try again.');
            stopScan();
          }
        }
      );
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        setScanError('Camera permission denied. Allow camera access and try again.');
      } else if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') {
        setScanError('No suitable camera found on this device.');
      } else {
        setScanError('Camera permission denied or unavailable.');
      }
      stopScan();
    }
  };

  useEffect(() => {
    return () => {
      stopScan();
    };
  }, []);

  const totalProducts = products.length;
  const totalStockItems = products.reduce((sum, product) => sum + Number(product.quantity || 0), 0);
  const totalValue = products.reduce(
    (sum, product) => sum + Number(product.price || 0) * Number(product.quantity || 0),
    0
  );
  const lowStockCount = products.filter(
    (product) => Number(product.quantity || 0) > 0 && Number(product.quantity || 0) <= LOW_STOCK_THRESHOLD
  ).length;

  return (
    <div className="products-shell">
      <header className="products-hero">
        <div className="products-hero-content">
          <div className="products-hero-info">
            <p className="products-kicker">CATALOG CONTROL</p>
            <h1 className="products-title">Products</h1>
            <p className="products-subtitle">Organize pricing, GST, and descriptions with ease.</p>
          </div>
          <div className="products-hero-stats">
            <div className="stat-card">
              <span className="stat-label">TOTAL PRODUCTS</span>
              <strong className="stat-value">{totalProducts}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">TOTAL STOCK</span>
              <strong className="stat-value">{totalStockItems} Items</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">INVENTORY VALUE</span>
              <strong className="stat-value">₹{totalValue.toFixed(2)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">LOW STOCK</span>
              <strong className="stat-value">{lowStockCount}</strong>
            </div>
          </div>
        </div>
      </header>

      <div className="products-layout">
        <section className="products-catalog">
          <div className="catalog-header">
            <div>
              <h2 className="catalog-title">Catalog Grid</h2>
              <p className="catalog-subtitle">Visual overview of your inventory.</p>
            </div>
            <div className="catalog-total">₹{totalValue.toFixed(2)} total value</div>
          </div>
          {products.length === 0 ? (
            <div className="catalog-empty">
              <div className="catalog-empty-box" aria-hidden="true">
                <svg viewBox="0 0 420 180" role="presentation">
                  <defs>
                    <linearGradient id="catalogGlow" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#dbeafe" />
                      <stop offset="100%" stopColor="#f5d0fe" />
                    </linearGradient>
                  </defs>
                  <rect x="20" y="20" width="380" height="140" rx="20" fill="url(#catalogGlow)" opacity="0.25" />
                  <rect x="80" y="46" width="140" height="90" rx="18" fill="#ffffff" />
                  <rect x="230" y="60" width="120" height="70" rx="14" fill="#ffffff" />
                  <rect x="98" y="64" width="104" height="12" rx="6" fill="#e2e8f0" />
                  <rect x="98" y="84" width="86" height="12" rx="6" fill="#e2e8f0" />
                  <rect x="246" y="78" width="88" height="10" rx="5" fill="#e2e8f0" />
                  <rect x="246" y="96" width="70" height="10" rx="5" fill="#e2e8f0" />
                  <rect x="150" y="104" width="90" height="6" rx="3" fill="#c7d2fe" />
                  <rect x="256" y="110" width="70" height="6" rx="3" fill="#c7d2fe" />
                </svg>
              </div>
              <p>No products found. Add your first product to populate the catalog.</p>
            </div>
          ) : (
            <div className="product-grid">
              {products.map(product => (
                <div key={product._id} className="product-card">
                  <div className="product-card-top">
                    <div className="product-image">
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt={product.name} />
                      ) : (
                        <span>{product.name?.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="product-meta">
                      <h3>{product.name}</h3>
                      <p className="product-description">{product.description || 'No description added yet.'}</p>
                    </div>
                    <div className="product-status">
                      {Number(product.quantity || 0) === 0 && (
                        <span className="stock-badge out">Out of Stock</span>
                      )}
                      {Number(product.quantity || 0) > 0 && Number(product.quantity || 0) <= LOW_STOCK_THRESHOLD && (
                        <span className="stock-badge low">Low Stock</span>
                      )}
                    </div>
                  </div>
                  <div className="product-details">
                    <div>
                      <span>Base Price</span>
                      <strong>₹{Number(product.price).toFixed(2)}</strong>
                    </div>
                    <div>
                      <span>Stock</span>
                      <strong>{Number(product.quantity || 0)} {product.unit}</strong>
                    </div>
                    <div>
                      <span>GST</span>
                      <strong>{product.gstRate}%</strong>
                    </div>
                  </div>
                  <div className="product-tags">
                    <span>{product.unit}</span>
                    <span>{product.gstRate}% GST</span>
                    <span>Pricing auto-adjusts by customer type</span>
                  </div>
                  <div className="action-buttons">
                    <button
                      onClick={() => handleEdit(product)}
                      className="btn-icon btn-edit"
                      title="Edit product"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDelete(product._id)}
                      className="btn-icon btn-delete"
                      title="Delete product"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="products-form-panel">
          <div className="products-form-card">
            <div className="form-card-header">
              <div>
                <h2 className="card-title">{editingId ? 'Edit Product' : 'Add New Product'}</h2>
                <p className="card-subtitle">Define pricing, unit, and GST.</p>
              </div>
              {editingId && (
                <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
              )}
            </div>

            {error && <div className="error-message">{error}</div>}
            <form onSubmit={handleSubmit} className="product-form">
              <div className="form-grid">
                <div className="form-group form-group-full">
                  <label>Name</label>
                  <input
                    type="text"
                    placeholder="Enter product name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group form-group-full">
                  <label>Barcode / SKU</label>
                  <div className="barcode-input">
                    <input
                      type="text"
                      placeholder="Enter barcode or SKU"
                      value={formData.sku}
                      onChange={(e) => setFormData({...formData, sku: e.target.value})}
                      ref={skuInputRef}
                    />
                    {scanSupport.camera && scanSupport.detector ? (
                      <button
                        type="button"
                        className="scan-button"
                        onClick={isScanning ? stopScan : startScan}
                      >
                        {isScanning ? 'Stop' : 'Scan Barcode'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="scan-button scan-button-secondary"
                        onClick={() => skuInputRef.current && skuInputRef.current.focus()}
                      >
                        Enter Manually
                      </button>
                    )}
                  </div>
                  {scanError && <p className="scan-error">{scanError}</p>}
                  {!scanSupport.camera && (
                    <p className="scan-note">
                      Camera access is unavailable. Use manual entry to add the SKU.
                    </p>
                  )}
                  {isScanning && (
                    <div className="scan-preview">
                      <video ref={videoRef} playsInline muted />
                      <p>Point your camera at the barcode.</p>
                    </div>
                  )}
                </div>
                  <div className="form-group">
                    <label>Base Price</label>
                    <div className="price-input">
                      <span className="currency">₹</span>
                      <input
                        type="text"
                        placeholder="0.00"
                        value={formData.price}
                        onChange={(e) => setFormData({...formData, price: e.target.value})}
                        required
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Available Quantity</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    />
                  </div>
                  <div className="form-group form-group-full">
                    <label>Product Image</label>
                    <div className="upload-card">
                      <div className="upload-info">
                        <p>Upload product image (800x800px)</p>
                        <span>Supports JPG, PNG up to 5MB</span>
                      </div>
                      <label className="upload-button">
                        <input type="file" accept="image/png,image/jpeg" onChange={handleImageChange} />
                        Upload Image
                      </label>
                      {imagePreview && (
                        <div className="upload-preview">
                          <img src={imagePreview} alt="Product preview" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="form-group form-group-full">
                    <label>Description</label>
                    <textarea
                      placeholder="Enter product description"
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      rows="3"
                    />
                  </div>
                  <div className="form-group">
                    <label>Unit</label>
                    <select
                      value={formData.unit}
                      onChange={(e) => setFormData({...formData, unit: e.target.value})}
                    >
                      <option value="piece">Piece</option>
                      <option value="box">Box</option>
                      <option value="kg">Kilogram</option>
                      <option value="liter">Liter</option>
                      <option value="packet">Packet</option>
                      <option value="service">Service</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>GST Rate (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      placeholder="18"
                      value={formData.gstRate}
                      onChange={(e) => setFormData({...formData, gstRate: e.target.value})}
                    />
                  </div>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn-primary">{editingId ? 'Update Product' : 'Save Product'}</button>
                </div>
              </form>
            </div>
          </aside>
      </div>
    </div>
  );
}

export default Products;
