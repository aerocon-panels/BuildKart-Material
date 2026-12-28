import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CreditCard, Search, ShoppingCart } from 'lucide-react';
import CartPanel from './components/CartPanel.jsx';
import CartPage from './components/CartPage.jsx';
import Estimator from './components/Estimator.jsx';
import PaymentDialog from './components/PaymentDialog.jsx';
import ProductCard from './components/ProductCard.jsx';
import ProductForm from './components/ProductForm.jsx';
import SettingsDialog from './components/SettingsDialog.jsx';
import SignupDialog from './components/SignupDialog.jsx';
import AccountDialog from './components/AccountDialog.jsx';
import OrderRequestPage from './components/OrderRequestPage.jsx';
import TrackOrdersPage from './components/TrackOrdersPage.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import {
  AEROCON_VARIANTS,
  AEROCON_CATEGORY_PATH,
  getAerocon50Variants,
  getAerocon75Variants,
  getAeroconRoute,
  getAeroconVariants,
  isAeroconSizeVariant,
} from './aeroconProducts.js';
import {
  BISON_BOARDS_CATEGORY_PATH,
  CATEGORIES,
  DEFAULT_SETTINGS,
  ensureBisonBoardProducts,
  getDiscountedUnitPrice,
  getAeroconDiscountLabel,
  getMarketUnitPrice,
  INITIAL_PRODUCTS,
  mergeCatalogPrices,
  money,
  readStorage,
  restoreAeroconDefaultRate,
  writeStorage,
} from './data.js';
import { createOrderRequest, loadCatalog, signUpCustomer } from './apiClient.js';
import { orderProductDetails, orderProductSlug } from './orderProducts.js';

const CUSTOMER_DEFAULTS = { name: '', phone: '', project: '', address: '', pin: '' };

// The code still uses the internal category name 'Bison Boards'.
// This only changes the name customers see on screen.
function displayCategoryName(value) {
  if (value === 'All materials') return 'All Products';
  if (value === 'Bison Boards') return 'Cement Boards';
  return value;
}

function formatStorePhone(phone) {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.startsWith('91') ? `+91 ${digits.slice(2)}` : `+${digits}`;
}

function App() {
  const [products, setProducts] = useState(() => ensureBisonBoardProducts(
    import.meta.env.PROD
      ? mergeCatalogPrices(INITIAL_PRODUCTS, [])
      : restoreAeroconDefaultRate(readStorage('bk_products', INITIAL_PRODUCTS)),
  ));
  const [databaseProducts, setDatabaseProducts] = useState([]);
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);
  const categories = CATEGORIES;
  const [catalogMode, setCatalogMode] = useState('loading');
  const [cart, setCart] = useState(() => readStorage('bk_cart', []));
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage('bk_settings', {}),
    location: DEFAULT_SETTINGS.location,
  }));
  const [customer, setCustomer] = useState(CUSTOMER_DEFAULTS);
  const [whatsAppOptIn, setWhatsAppOptIn] = useState(false);
  const [category, setCategory] = useState('All materials');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [editingProduct, setEditingProduct] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(() => {
    const parameters = new URLSearchParams(window.location.search);
    return parameters.has('payOrder') || parameters.get('paymentPreview') === 'true';
  });
  const [notice, setNotice] = useState('');
  const [signedUp, setSignedUp] = useState(() => readStorage('bk_signup', null));
  const [admin, setAdmin] = useState(() => readStorage('bk_admin', null));
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupReturnPath, setSignupReturnPath] = useState('/cart');
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(INITIAL_PRODUCTS[0].id);
  const [length, setLength] = useState('20');
  const [width, setWidth] = useState('8');
  const [wastage, setWastage] = useState(5);
  const [advance, setAdvance] = useState(10);
  const aeroconVariants = useMemo(
    () => getAeroconVariants(catalogMode === 'local' ? products : databaseProducts, catalogMode !== 'local'),
    [products, databaseProducts, catalogMode],
  );
  const aerocon75Variants = useMemo(
    () => getAerocon75Variants(catalogMode === 'local' ? products : databaseProducts, catalogMode !== 'local'),
    [products, databaseProducts, catalogMode],
  );
  const aerocon50Variants = useMemo(
    () => getAerocon50Variants(catalogMode === 'local' ? products : databaseProducts, catalogMode !== 'local'),
    [products, databaseProducts, catalogMode],
  );
  const aeroconRoute = getAeroconRoute(currentPath);
  const isBisonCategoryRoute = currentPath === BISON_BOARDS_CATEGORY_PATH;
  const bisonProducts = useMemo(
    () => products.filter((product) => product.category === 'Bison Boards'),
    [products],
  );
  const aeroconSizeListVariants = aeroconRoute?.slug === AEROCON_VARIANTS[1].slug
    ? aerocon50Variants
    : aerocon75Variants;
  const aeroconSizeListThickness = aeroconRoute?.slug === AEROCON_VARIANTS[1].slug ? '50mm' : '75mm';
  const allAeroconSizeVariants = useMemo(
    () => [...aerocon75Variants, ...aerocon50Variants],
    [aerocon75Variants, aerocon50Variants],
  );
  const selectedAeroconVariant = aeroconRoute?.type === 'product'
    ? aeroconVariants.find((variant) => variant.path === currentPath)
    : null;
  const selectedAeroconSizeVariant = aeroconRoute?.type === 'size-detail'
    ? allAeroconSizeVariants.find((variant) => variant.sku === aeroconRoute.sku)
    : null;
  const orderableProducts = useMemo(
    () => [...products, ...aeroconVariants, ...allAeroconSizeVariants],
    [products, aeroconVariants, allAeroconSizeVariants],
  );
  const orderProductSlugFromPath = currentPath === '/cement-board/order'
    ? 'cement-board-12mm'
    : currentPath.match(/^\/order\/([^/]+)$/)?.[1];
  const selectedOrderProduct = orderableProducts.find((product) => orderProductSlug(product) === orderProductSlugFromPath)
    || (currentPath === '/cement-board/order' ? bisonProducts.find((product) => product.category === 'Bison Boards') : null);
  const selectedOrderProductDetails = selectedOrderProduct
    ? orderProductDetails(selectedOrderProduct, {}, orderableProducts)
    : null;

  useEffect(() => {
    setWhatsAppOptIn(false);
  }, [customer.phone]);

  useEffect(() => {
    function handlePopState() {
      setCurrentPath(window.location.pathname);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if ((currentPath === '/cement-board/order' || /^\/order\/[^/]+$/.test(currentPath)) && !signedUp?.accessToken) {
      setSignupReturnPath(currentPath);
      setSignupOpen(true);
    }
    if (currentPath === '/track-order' && !signedUp?.accessToken) {
      setSignupReturnPath('/track-order');
      setSignupOpen(true);
    }
    if (currentPath === '/admin' && !admin?.accessToken) {
      setAccountOpen(true);
    }
  }, [currentPath, signedUp?.accessToken, admin?.accessToken]);

  useEffect(() => {
    const controller = new AbortController();
    loadCatalog(controller.signal)
      .then((catalog) => {
        const mergedProducts = mergeCatalogPrices(INITIAL_PRODUCTS, catalog.products);
        setDatabaseProducts(catalog.products);
        setProducts(ensureBisonBoardProducts(mergedProducts));
        setSelectedId(mergedProducts[0]?.id || '');
        const catalogVariants = getAeroconVariants(catalog.products, true);
        const catalog75Variants = getAerocon75Variants(catalog.products, true);
        const catalog50Variants = getAerocon50Variants(catalog.products, true);
        const catalogSizeVariants = [...catalog75Variants, ...catalog50Variants];
        setCart((current) => current.reduce((merged, item) => {
          const currentVariant = item.product.category === 'Aerocon Panels'
            ? (isAeroconSizeVariant(item.product)
              ? catalogSizeVariants.find((variant) => (
                variant.sku === item.product.sku
                || variant.sku.replace('-75-', '-175-') === item.product.sku
              ))
              : catalogVariants.find((variant) => variant.thickness === item.product.thickness && variant.priceAvailable))
            : null;
          const databaseProduct = mergedProducts.find((product) => (
            (item.product.sku && product.sku === item.product.sku)
            || product.id === item.product.id
          ));
          const product = currentVariant || databaseProduct || item.product;
          const existing = merged.find((entry) => entry.product.id === product.id);
          if (existing) {
            existing.quantity += item.quantity;
          } else {
            merged.push({ product, quantity: item.quantity });
          }
          return merged;
        }, []));
        setCatalogMode('api');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        console.error('Unable to load the BuildKart API catalogue.', error);
        if (import.meta.env.PROD) {
          setDatabaseProducts([]);
          setProducts(ensureBisonBoardProducts(mergeCatalogPrices(INITIAL_PRODUCTS, [])));
          setCatalogMode('error');
        } else {
          setCatalogMode('local');
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (catalogMode === 'local' && !writeStorage('bk_products', products)) {
      notify('Product changes could not be saved in this browser.');
    }
  }, [products, catalogMode]);

  useEffect(() => {
    if (!writeStorage('bk_cart', cart)) notify('Your cart could not be saved in this browser.');
  }, [cart]);

  useEffect(() => {
    if (!writeStorage('bk_settings', settings)) notify('Store settings could not be saved in this browser.');
  }, [settings]);

  const storeProducts = useMemo(
    () => products.filter((product) => (
      (product.isStorefrontPrimary || !isAeroconSizeVariant(product))
      && !product.isBisonVariant
    )),
    [products],
  );
  const estimatorProducts = useMemo(
    () => [...storeProducts, ...bisonProducts.filter((product) => product.isBisonVariant), ...allAeroconSizeVariants],
    [storeProducts, bisonProducts, allAeroconSizeVariants],
  );
  useEffect(() => {
    if (catalogMode !== 'local') return;

    const allAeroconSizeVariants = [...aerocon75Variants, ...aerocon50Variants];
    setCart((current) => current.reduce((merged, item) => {
      const isSizeVariant = isAeroconSizeVariant(item.product);
      const canonicalSku = item.product.sku?.replace('-175-', '-75-');
      const product = isSizeVariant
        ? allAeroconSizeVariants.find((variant) => variant.sku === canonicalSku) || item.product
        : item.product;
      const existingIndex = isSizeVariant
        ? merged.findIndex((entry) => entry.product.sku === product.sku)
        : -1;

      if (existingIndex >= 0) {
        const existing = merged[existingIndex];
        merged[existingIndex] = { ...existing, quantity: existing.quantity + item.quantity };
      } else {
        merged.push({ product, quantity: item.quantity });
      }
      return merged;
    }, []));
  }, [catalogMode, aerocon75Variants, aerocon50Variants]);
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    // storeProducts only has the main product of each category, so the
    // Cement Boards tab shows just the one main card. Its sizes open on the next page.
    const result = storeProducts.filter((product) => {
      const categoryMatches = category === 'All materials' || product.category === category;
      const searchMatches = `${product.name} ${product.category} ${product.spec} ${product.description}`.toLowerCase().includes(query);
      return categoryMatches && searchMatches;
    });
    if (sort === 'price-low') result.sort((first, second) => getDiscountedUnitPrice(first) - getDiscountedUnitPrice(second));
    if (sort === 'price-high') result.sort((first, second) => getDiscountedUnitPrice(second) - getDiscountedUnitPrice(first));
    return result;
  }, [storeProducts, category, search, sort]);

  const isCartRoute = currentPath === '/cart';
  const isCheckoutRoute = currentPath === '/checkout';
  const isOrderRequestRoute = currentPath === '/cement-board/order' || /^\/order\/[^/]+$/.test(currentPath);
  const isTrackOrdersRoute = currentPath === '/track-order';
  const isAdminRoute = currentPath === '/admin';
  const hasPriceOnRequest = cart.some(({ product }) => product.priceAvailable === false);
  const subtotal = cart.reduce((sum, item) => (
    item.product.priceAvailable === false
      ? sum
      : sum + item.quantity * getDiscountedUnitPrice(item.product)
  ), 0);
  const units = cart.reduce((sum, item) => sum + item.quantity, 0);
  const discount = units >= 50 ? 0.1 : units >= 25 ? 0.05 : 0;
  const discountedSubtotal = subtotal * (1 - discount);
  const gst = discountedSubtotal * 0.18;
  const total = discountedSubtotal + gst;
  const displayPhone = formatStorePhone(settings.phone);

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2600);
  }

  function navigate(path) {
    window.history.pushState({}, '', path);
    setCurrentPath(window.location.pathname);
    window.scrollTo(0, 0);
    const hash = path.includes('#') ? path.slice(path.indexOf('#') + 1) : '';
    if (hash) window.setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 0);
  }

  function addToCart(product, quantity = 1) {
    if (!product || quantity < 1) return;
    setCart((current) => {
      const found = current.find((item) => item.product.id === product.id);
      return found
        ? current.map((item) => item.product.id === product.id ? { ...item, product, quantity: item.quantity + quantity } : item)
        : [...current, { product, quantity }];
    });
    notify('Material added to your project cart.');
  }

  function openCart() {
    if (!signedUp?.accessToken) {
      setSignupReturnPath('/cart');
      setSignupOpen(true);
      return;
    }
    navigate('/cart');
  }

  async function handleSignup(details) {
    const saved = await signUpCustomer(details);
    const account = { ...details, ...saved, address: saved.address || details.address || '' };
    writeStorage('bk_signup', account);
    setSignedUp(account);
    setCustomer((current) => ({
      ...current,
      name: account.name,
      phone: account.phone,
      address: account.address,
    }));
    setSignupOpen(false);
    navigate(signupReturnPath);
  }

  function requireCustomer(path) {
    if (signedUp?.accessToken) {
      navigate(path);
      return;
    }
    setSignupReturnPath(path);
    setSignupOpen(true);
  }

  function requestProductOrder(product) {
    requireCustomer(`/order/${orderProductSlug(product)}`);
  }

  function requestProductOrderWithQuantity(product, quantity) {
    const path = `/order/${orderProductSlug(product)}${Number(quantity) > 0 ? `?quantity=${Math.floor(Number(quantity))}` : ''}`;
    requireCustomer(path);
  }

  function handleAdminSuccess(adminSession) {
    writeStorage('bk_admin', adminSession);
    setAdmin(adminSession);
    setAccountOpen(false);
    navigate('/admin');
  }

  function handleAdminLogout() {
    writeStorage('bk_admin', null);
    setAdmin(null);
    navigate('/');
    notify('Admin logged out.');
  }

  function updateCartQuantity(productId, delta) {
    setCart((current) => current.map((item) => item.product.id === productId
      ? { ...item, quantity: Math.max(1, item.quantity + delta) }
      : item));
  }

  function saveProduct(product) {
    setProducts((current) => current.some((item) => item.id === product.id)
      ? current.map((item) => item.id === product.id ? product : item)
      : [...current, product]);
    setCart((current) => current.map((item) => item.product.id === product.id ? { ...item, product } : item));
    setFormOpen(false);
    setEditingProduct(null);
    notify(editingProduct ? 'Product changes saved.' : 'Product added to the catalogue.');
  }

  function deleteProduct(product) {
    if (!window.confirm(`Remove "${product.name}" from the catalogue?`)) return;
    const remaining = products.filter((item) => item.id !== product.id);
    setProducts(remaining);
    setCart((current) => current.filter((item) => item.product.id !== product.id));
    setSelectedId((current) => current === product.id ? remaining[0]?.id || '' : current);
    if (category === product.category) setCategory('All materials');
    notify('Product removed from the catalogue.');
  }

  function updateCustomer(field, value) {
    setCustomer((current) => ({ ...current, [field]: value }));
  }

  function quoteMessage() {
    const lines = cart.map(({ product, quantity }) => (
      `• ${product.name}${product.thickness ? ` (${product.thickness})` : ''} — ${quantity} units — ${product.priceAvailable === false ? 'Price on Request' : `${money(getDiscountedUnitPrice(product))} / unit — ${money(quantity * getDiscountedUnitPrice(product))}`}`
    ));
    return [
      `${settings.storeName.toUpperCase()} — MATERIAL QUOTATION`,
      `Customer: ${customer.name || 'Not provided'}${customer.phone ? ` (${customer.phone})` : ''}`,
      `Project: ${customer.project || 'General construction'}`,
      `Site: ${[customer.address, customer.pin].filter(Boolean).join(', ') || 'Not provided'}`,
      '',
      ...lines,
      '',
      `Materials subtotal${hasPriceOnRequest ? ' (priced items only)' : ''}: ${money(subtotal)}`,
      `Wholesale discount (${discount * 100}%): -${money(subtotal * discount)}`,
      `Approx. GST (18%): ${money(gst)}`,
      `Estimated total${hasPriceOnRequest ? ' (before requested prices)' : ''}: ${money(total)}`,
      `UPI advance (${advance}%): ${money(total * advance / 100)}`,
      `Store contact: ${displayPhone}`,
      `UPI: ${settings.upi || 'Please confirm with the store'}`,
      ...(hasPriceOnRequest ? ['Price on Request items require store confirmation before payment.'] : []),
      'Estimate only; delivery and final site measurements are subject to confirmation.',
    ].join('\n');
  }

  function sendWhatsApp() {
    const phone = settings.phone.replace(/[^\d]/g, '');
    if (!phone) {
      notify('Add a valid store WhatsApp number in settings first.');
      return;
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(quoteMessage())}`, '_blank', 'noopener,noreferrer');
  }

  function downloadPdf() {
    import('jspdf').then(({ jsPDF }) => {
      const pdf = new jsPDF();
      const left = 16;
      let y = 20;
      const addText = (text, size = 10, gap = 7) => {
        pdf.setFontSize(size);
        const lines = pdf.splitTextToSize(text, 178);
        if (y + lines.length * gap > 280) {
          pdf.addPage();
          y = 18;
        }
        pdf.text(lines, left, y);
        y += lines.length * gap;
      };

      addText(settings.storeName, 19, 9);
      addText('Material quotation', 13, 8);
      addText(`Customer: ${customer.name || 'Not provided'}${customer.phone ? ` · ${customer.phone}` : ''}`);
      addText(`Project: ${customer.project || 'General construction'}`);
      addText(`Site: ${[customer.address, customer.pin].filter(Boolean).join(', ') || 'Not provided'}`);
      addText(`Store location: ${settings.location}`);
      if (settings.gstin) addText(`GSTIN: ${settings.gstin}`);
      y += 3;
      cart.forEach(({ product, quantity }) => {
        addText(`${product.name}${product.thickness ? ` (${product.thickness})` : ''} — ${quantity} units — ${product.priceAvailable === false ? 'Price on Request' : `${money(getDiscountedUnitPrice(product))} / unit (market ${money(getMarketUnitPrice(product))}) — ${money(quantity * getDiscountedUnitPrice(product))}`}`);
      });
      y += 3;
      addText(`Materials subtotal${hasPriceOnRequest ? ' (priced items only)' : ''}: ${money(subtotal)}`);
      addText(`Wholesale discount (${discount * 100}%): -${money(subtotal * discount)}`);
      addText(`Approx. GST (18%): ${money(gst)}`);
      addText(`Estimated total${hasPriceOnRequest ? ' (before requested prices)' : ''}: ${money(total)}`, 13, 9);
      if (hasPriceOnRequest) addText('Price on Request items require store confirmation before payment.');
      addText(`UPI advance (${advance}%): ${money(total * advance / 100)}`);
      addText(`WhatsApp: +${settings.phone} · UPI: ${settings.upi || 'Not configured'}`);
      addText('Estimate only. Delivery and final site measurements are subject to confirmation.', 8, 6);
      pdf.save('BuildKart-Material-Quotation.pdf');
    }).catch((error) => {
      console.error('Unable to generate the quotation PDF.', error);
      notify('The quotation PDF could not be created. Please try again.');
    });
  }

  function openProductForm(product = null) {
    setEditingProduct(product);
    setFormOpen(true);
  }

  function openCartPayment() {
    if (hasPriceOnRequest) {
      notify('Price on Request items must be confirmed by the store before payment.');
      return;
    }
    setPaymentOpen(true);
  }

  function payForProduct(product) {
    addToCart(product);
    if (product.priceAvailable === false || hasPriceOnRequest) {
      notify('Price on Request items must be confirmed by the store before payment.');
      return;
    }
    setPaymentOpen(true);
  }

  function estimateProduct(product) {
    setSelectedId(product.id);
    document.getElementById('estimator')?.scrollIntoView({ behavior: 'smooth' });
  }

  function saveSettings(nextSettings) {
    setSettings(nextSettings);
    setSettingsOpen(false);
    notify('Store contact and payment settings saved.');
  }

  const cartPanel = (
    <CartPanel
      cart={cart}
      onQuantity={updateCartQuantity}
      onRemove={(id) => setCart((current) => current.filter((item) => item.product.id !== id))}
      customer={customer}
      onCustomer={updateCustomer}
      whatsAppOptIn={whatsAppOptIn}
      onWhatsAppOptIn={setWhatsAppOptIn}
      subtotal={subtotal}
      units={units}
      discount={discount}
      gst={gst}
      total={total}
      phone={displayPhone}
      upi={settings.upi}
      advance={advance}
      onAdvance={setAdvance}
      onWhatsApp={sendWhatsApp}
      onPdf={downloadPdf}
      onPayment={openCartPayment}
      checkoutMode={isCheckoutRoute}
    />
  );

  return (
    <>
      <header className="site-header">
        <div className="brand">
          <img className="brand-mark" src="/buildkart-logo.svg" alt="" />
          <span className="brand-copy">
            <span className="brand-title"><strong>BuildKart-Store</strong></span>
            <small>Your Dream, Our Construction</small>
          </span>
        </div>
        <label className="header-search">
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Aerocon panels, Cement boards, roofing sheets, elevation planks..." aria-label="Search materials" />
          <span className="header-search-action" aria-hidden="true"><Search size={21} /></span>
        </label>
        <div className="header-actions">
          <button type="button" className="header-action" aria-label="Track Order" onClick={() => requireCustomer('/track-order')}>
            <span className="header-action-icon" aria-hidden="true">🚚</span><span>Track Order</span>
          </button>
          <a className="header-action" aria-label="Help" href="/help.html">
            <span className="header-action-icon" aria-hidden="true">🎧</span><span>Help</span>
          </a>
          <button type="button" className="header-action" aria-label="Account" onClick={() => setAccountOpen(true)}>
            <span className="header-action-icon" aria-hidden="true">👤</span><span>Account</span>
          </button>
          <button type="button" className="header-action header-action-cart" onClick={openCart} aria-label={`Cart, ${units} items`}>
            <span className="header-action-icon" aria-hidden="true">🛒</span><span>Cart <b>{units}</b></span>
          </button>
        </div>
      </header>

      <main>
        {isCartRoute && (
          <CartPage
            cart={cart}
            onQuantity={updateCartQuantity}
            onRemove={(id) => setCart((current) => current.filter((item) => item.product.id !== id))}
            subtotal={subtotal}
            total={total}
            onContinueShopping={() => navigate('/#products')}
            onCheckout={() => navigate('/checkout')}
          />
        )}

        {isOrderRequestRoute && signedUp?.accessToken && selectedOrderProduct && selectedOrderProductDetails && (
          <OrderRequestPage
            customer={signedUp || CUSTOMER_DEFAULTS}
            key={currentPath}
            productDetails={selectedOrderProductDetails}
            initialQuantity={new URLSearchParams(window.location.search).get('quantity')}
            onCustomer={(field, value) => {
              const account = { ...(signedUp || {}), [field]: value };
              setSignedUp(account);
              writeStorage('bk_signup', account);
              setCustomer((current) => ({ ...current, [field]: value }));
            }}
            onSubmit={createOrderRequest}
            onBack={() => navigate(selectedOrderProduct.category === 'Aerocon Panels'
              ? AEROCON_CATEGORY_PATH
              : selectedOrderProduct.category === 'Bison Boards'
                ? BISON_BOARDS_CATEGORY_PATH
                : '/#products')}
          />
        )}

        {isTrackOrdersRoute && signedUp?.accessToken && (
          <TrackOrdersPage onBack={() => navigate('/')} />
        )}

        {isAdminRoute && admin?.accessToken && (
          <AdminDashboard onLogout={handleAdminLogout} />
        )}

        {isCheckoutRoute && (
          <section className="section checkout-heading">
            <button type="button" className="button button-outline" onClick={() => navigate('/#products')}>
              <ArrowLeft size={16} /> Back to Products
            </button>
            <p className="eyebrow">BUILDKART CHECKOUT</p>
            <h1>Review your products</h1>
            <p>Check quantities and confirm any Price on Request items with the store before payment.</p>
          </section>
        )}

        {!aeroconRoute && !isBisonCategoryRoute && !isCheckoutRoute && !isCartRoute && !isOrderRequestRoute && !isTrackOrdersRoute && !isAdminRoute && <>
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-main">
              <div className="hero-copy">
                <p className="hero-eyebrow">PREMIUM MATERIALS <span>|</span> BEST BRANDS <span>|</span> FAST DELIVERY</p>
                <h1>
                  <span>Heavy Building &amp;</span>{' '}
                  <span className="hero-title-highlight">Architectural Panels</span>
                </h1>
                <p>Order Aerocon panels, Bison boards, roofing sheets, and elevation planks with project bill generation and easy order requests.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section catalogue-section" id="products">
          <div className="category-tabs" role="group" aria-label="Filter by category">
            {['All materials', ...categories].map((value) => (
              <button type="button" key={value} className={category === value ? 'tab-active' : ''} onClick={() => setCategory(value)}>{displayCategoryName(value)}</button>
            ))}
          </div>
          <div className="section-heading">
            <div>
              <span className="eyebrow">BUILDKART MATERIALS</span>
              <h2>{category === 'All materials' ? 'All Building Materials' : displayCategoryName(category)}</h2>
              <p>Showing {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}</p>
            </div>
            <label className="sort-field"><span>Sort by:</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
              </select>
            </label>
          </div>
          {catalogMode === 'loading' && <p className="catalogue-status" role="status">Loading products and prices…</p>}
          {catalogMode === 'error' && <p className="catalogue-status" role="alert">Product prices could not be loaded. Please try again later.</p>}
          {catalogMode === 'api' && products.length === 0 && (
            <p className="catalogue-status" role="status">No products are available in the database yet.</p>
          )}
          {formOpen && <ProductForm product={editingProduct} onSave={saveProduct} onClose={() => { setFormOpen(false); setEditingProduct(null); }} />}
          {catalogMode === 'loading' ? null : filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => {
                const isAeroconProduct = product.id === 'aerocon-sandwich-panel' || (
                  product.category === 'Aerocon Panels' && /aerocon sandwich/i.test(product.name)
                );
                const opensBisonCategory = product.category === 'Bison Boards' && !product.isBisonVariant;
                const openHref = opensBisonCategory ? BISON_BOARDS_CATEGORY_PATH : AEROCON_CATEGORY_PATH;

                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdd={addToCart}
                    onPay={payForProduct}
                    onOrderRequest={requestProductOrder}
                    onEstimate={estimateProduct}
                    onEdit={catalogMode === 'local' ? openProductForm : undefined}
                    onDelete={catalogMode === 'local' ? deleteProduct : undefined}
                    onOpen={isAeroconProduct
                      ? () => navigate(AEROCON_CATEGORY_PATH)
                      : opensBisonCategory
                        ? () => navigate(BISON_BOARDS_CATEGORY_PATH)
                        : undefined}
                    openHref={openHref}
                  />
                );
              })}
            </div>
          ) : products.length > 0 ? <div className="empty-results">No matching products found. Try a different search or category.</div> : null}
          <p className="catalogue-footnote">Sample catalogue rates are estimates. Confirm availability, taxes, and delivery terms with the store.</p>
        </section>
        </>}

        {isBisonCategoryRoute && (
          <section className="section catalogue-section bison-page">
            <button type="button" className="button button-outline aerocon-back" onClick={() => navigate('/#products')}>
              <ArrowLeft size={16} /> Back to Products
            </button>
            <div className="section-heading">
              <div>
                <span className="eyebrow">CEMENT BOARDS</span>
                <h2>Cement Bonded Particle Boards</h2>
                <p>Select the board thickness and size for your order request.</p>
              </div>
            </div>
            {catalogMode === 'loading' && <p className="catalogue-status" role="status">Loading cement board options…</p>}
            <div className="product-grid bison-size-grid">
              {bisonProducts.filter((product) => product.isBisonVariant).slice(0, 5).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={addToCart}
                  onPay={payForProduct}
                  onOrderRequest={requestProductOrder}
                  onEstimate={estimateProduct}
                  onEdit={catalogMode === 'local' ? openProductForm : undefined}
                  onDelete={catalogMode === 'local' ? deleteProduct : undefined}
                />
              ))}
            </div>
          </section>
        )}

        {aeroconRoute?.type === 'category' && (
          <section className="section catalogue-section aerocon-page">
            <button type="button" className="button button-outline aerocon-back" onClick={() => navigate('/#products')}>
              <ArrowLeft size={16} /> Back to Products
            </button>
            <div className="section-heading">
              <div>
                <span className="eyebrow">AEROCON PANELS</span>
                <h2>Aerocon Sandwich Partition Panels</h2>
                <p>Choose a panel thickness to view product details.</p>
              </div>
            </div>
            {catalogMode === 'loading' && <p className="catalogue-status" role="status">Loading current variant prices…</p>}
            <div className="product-grid aerocon-variant-grid">
              {aeroconVariants.map((variant) => (
                <ProductCard
                  key={variant.slug}
                  product={variant}
                  onAdd={addToCart}
                  onPay={payForProduct}
                  onOrderRequest={requestProductOrder}
                  onOpen={() => navigate(variant.path)}
                  openHref={variant.path}
                  variantActions
                  hideCategory={variant.thickness === '75mm' || variant.thickness === '50mm'}
                  sizeCard={variant.thickness === '75mm' || variant.thickness === '50mm'}
                  showPricePerSqFt
                />
              ))}
            </div>
            {aeroconVariants.some((variant) => !variant.priceAvailable) && (
              <p className="catalogue-footnote" role="status">
                Prices and availability are confirmed by the store after your request.
              </p>
            )}
          </section>
        )}

        {aeroconRoute?.type === 'size-list' && (
          <section className="section catalogue-section aerocon-page">
            <div className="aerocon-detail-navigation">
              <button type="button" className="button button-outline" onClick={() => navigate(AEROCON_CATEGORY_PATH)}>
                <ArrowLeft size={16} /> Back to variants
              </button>
              <button type="button" className="button button-outline" onClick={() => navigate('/#products')}>
                Back to Products
              </button>
            </div>
            <div className="section-heading">
              <div>
                <span className="eyebrow">AEROCON PANELS · {aeroconSizeListThickness.toUpperCase()}</span>
                <h2>Aerocon Sandwich Partition Panel – {aeroconSizeListThickness}</h2>
                <p>Select a panel size and submit a no-payment order request.</p>
              </div>
            </div>
            <div className="product-grid aerocon-size-grid">
              {aeroconSizeListVariants.map((variant) => (
                <ProductCard
                  key={variant.sku}
                  product={variant}
                  onAdd={addToCart}
                  onPay={payForProduct}
                  onOrderRequest={requestProductOrder}
                  onEstimate={estimateProduct}
                  onOpen={() => navigate(variant.path)}
                  openHref={variant.path}
                  variantActions
                  hideCategory
                  sizeCard
                />
              ))}
            </div>
          </section>
        )}

        {aeroconRoute?.type === 'size-detail' && selectedAeroconSizeVariant && (
          <section className="section aerocon-detail-section">
            <div className="aerocon-detail-navigation">
              <button
                type="button"
                className="button button-outline"
                onClick={() => navigate(`/products/${AEROCON_VARIANTS.find((variant) => variant.thickness === selectedAeroconSizeVariant.thickness).slug}`)}
              >
                <ArrowLeft size={16} /> Back to {selectedAeroconSizeVariant.thickness} sizes
              </button>
              <button type="button" className="button button-outline" onClick={() => navigate('/#products')}>
                Back to Products
              </button>
            </div>
            <article className="aerocon-detail-card aerocon-size-detail-card">
              <div className="aerocon-detail-image">
                <img src={selectedAeroconSizeVariant.image} alt={selectedAeroconSizeVariant.name} />
              </div>
              <div className="aerocon-detail-content">
                <span className="eyebrow">AEROCON PANELS</span>
                <h1>Aerocon Sandwich Partition Panel – {selectedAeroconSizeVariant.thickness}</h1>
                <p>{selectedAeroconSizeVariant.description}</p>
                <p className="aerocon-detail-thickness">Thickness: {selectedAeroconSizeVariant.thickness}</p>
                <div className="aerocon-detail-purchase">
                  <div className="aerocon-detail-price">
                    <small>{getAeroconDiscountLabel(selectedAeroconSizeVariant)}</small>
                    <strong>{money(getDiscountedUnitPrice(selectedAeroconSizeVariant))}<span>/unit</span></strong>
                    <span className="old-price">M.R.P. <del>{money(getMarketUnitPrice(selectedAeroconSizeVariant))}</del></span>
                    <span>{selectedAeroconSizeVariant.dimensions} · {selectedAeroconSizeVariant.coverage} SFT</span>
                  </div>
                  <div className="aerocon-detail-actions">
                    <button
                      type="button"
                      className="button button-soft"
                      onClick={() => addToCart(selectedAeroconSizeVariant)}
                    >
                      <ShoppingCart size={16} /> Add to Cart
                    </button>
                    <button
                      type="button"
                      className="button button-pay"
                      onClick={() => payForProduct(selectedAeroconSizeVariant)}
                    >
                      <CreditCard size={14} /> Pay
                    </button>
                    <button type="button" className="button button-primary" onClick={() => requestProductOrder(selectedAeroconSizeVariant)}>
                      Order
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </section>
        )}

        {aeroconRoute?.type === 'product' && selectedAeroconVariant && (
          <section className="section aerocon-detail-section">
            <div className="aerocon-detail-navigation">
              <button type="button" className="button button-outline" onClick={() => navigate(AEROCON_CATEGORY_PATH)}>
                <ArrowLeft size={16} /> Back to variants
              </button>
              <button type="button" className="button button-outline" onClick={() => navigate('/#products')}>
                Back to Products
              </button>
            </div>
            <article className="aerocon-detail-card">
              <div className="aerocon-detail-image">
                <img src={selectedAeroconVariant.image} alt={selectedAeroconVariant.name} />
              </div>
              <div className="aerocon-detail-content">
                <span className="eyebrow">AEROCON PANELS</span>
                <h1>{selectedAeroconVariant.name}</h1>
                <p className="aerocon-detail-thickness">Thickness: {selectedAeroconVariant.thickness}</p>
                <p>{selectedAeroconVariant.description}</p>
                <div className="aerocon-detail-purchase">
                  {selectedAeroconVariant.priceAvailable ? (
                    <div className="aerocon-detail-price">
                      <small>{getAeroconDiscountLabel(selectedAeroconVariant)}</small>
                      <strong>{money(getDiscountedUnitPrice(selectedAeroconVariant))}<span>/unit</span></strong>
                      <span className="old-price">M.R.P. <del>{money(getMarketUnitPrice(selectedAeroconVariant))}</del></span>
                      <span>{selectedAeroconVariant.spec}</span>
                    </div>
                  ) : (
                    <div className="aerocon-detail-price">
                      <small>Price</small>
                      <strong className="price-unavailable">Price on Request</strong>
                      <span>Current price is not present in the product catalogue.</span>
                    </div>
                  )}
                  <div className="aerocon-detail-actions">
                    <button
                      type="button"
                      className="button button-soft"
                      onClick={() => addToCart(selectedAeroconVariant)}
                    >
                      <ShoppingCart size={16} /> Add to Cart
                    </button>
                    <button
                      type="button"
                      className="button button-pay"
                      onClick={() => payForProduct(selectedAeroconVariant)}
                    >
                      <CreditCard size={14} /> Pay
                    </button>
                    <button type="button" className="button button-primary" onClick={() => requestProductOrder(selectedAeroconVariant)}>
                      Order
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </section>
        )}

        {isCheckoutRoute ? cartPanel : !isCartRoute && !isOrderRequestRoute && !isTrackOrdersRoute && !isAdminRoute && !isCheckoutRoute && <>
        <Estimator
          products={estimatorProducts}
          selectedId={selectedId}
          onSelect={setSelectedId}
          length={length}
          onLength={setLength}
          width={width}
          onWidth={setWidth}
          wastage={wastage}
          onWastage={setWastage}
          onAdd={addToCart}
        />
        </>}
      </main>

      <footer className="site-footer">
        <div><strong>{settings.storeName}</strong><span>{settings.location}</span></div>
        <div>
          <span>Contact: {displayPhone}{settings.phone2 ? `, ${formatStorePhone(settings.phone2)}` : ''}</span>
          {settings.gstin && <span>GSTIN: {settings.gstin}</span>}
        </div>
        <small>Product rates, availability, delivery, and final taxes are subject to confirmation.</small>
      </footer>
      {settingsOpen && <SettingsDialog settings={settings} onSave={saveSettings} onClose={() => setSettingsOpen(false)} />}
      {paymentOpen && (
        <PaymentDialog
          onClose={() => setPaymentOpen(false)}
          upi={settings.upi}
          storeName={settings.storeName}
          phone={displayPhone}
          initialOrderNumber={new URLSearchParams(window.location.search).get('payOrder') || ''}
          initialPaymentType={new URLSearchParams(window.location.search).get('paymentType') || ''}
          initialPreviewAmount={Number(new URLSearchParams(window.location.search).get('amount')) || 0}
          initialPreviewTotal={Number(new URLSearchParams(window.location.search).get('previewTotal')) || 0}
          cart={cart}
          cartTotal={total}
          customerDetails={customer}
          whatsAppOptIn={whatsAppOptIn}
          canCheckout={catalogMode === 'api'}
        />
      )}
      {signupOpen && (
        <SignupDialog
          initialDetails={signedUp}
          onSubmit={handleSignup}
          onClose={() => setSignupOpen(false)}
        />
      )}
      {accountOpen && (
        <AccountDialog
          onClose={() => setAccountOpen(false)}
          onCustomerLogin={() => {
            setAccountOpen(false);
            requireCustomer(isOrderRequestRoute || isTrackOrdersRoute ? currentPath : '/cart');
          }}
          onAdminSuccess={handleAdminSuccess}
        />
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </>
  );
}

export default App;