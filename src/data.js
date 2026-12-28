export const CATEGORIES = [
  'Aerocon Panels',
  'Bison Boards',
  'Roofing Sheets',
  'Elevation Planks',
];

export const UNIT_DISCOUNT_RATE = 0.30;

export const AEROCON_MARKET_PRICES = {
  'AEROCON-SANDWICH-50': 1960,
  'AEROCON-SANDWICH-50-8FT': 1960,
  'AEROCON-SANDWICH-50-9FT': 2205,
  'AEROCON-SANDWICH-50-10FT': 2450,
  'AEROCON-SANDWICH-75-10FT': 3000,
  'AEROCON-SANDWICH-75-9FT': 2700,
  'AEROCON-SANDWICH-75-8FT': 2400,
};

export function isAeroconPanelProduct(product) {
  const sku = String(product?.sku || '').toUpperCase();
  return product?.thickness === '50mm'
    || product?.thickness === '75mm'
    || /^AEROCON-SANDWICH-(50|75|175)(-|$)/.test(sku);
}

export function getAeroconDiscountLabel(product) {
  const sku = String(product?.sku || '').toUpperCase();
  const is50mm = product?.thickness === '50mm' || /^AEROCON-SANDWICH-50(-|$)/.test(sku);
  return is50mm ? '31% Discounted Price' : '30% Discounted Price';
}

export function getMarketUnitPrice(product) {
  if (isAeroconPanelProduct(product)) {
    const sku = String(product?.sku || '').toUpperCase();
    const marketSku = sku.replace(/^AEROCON-SANDWICH-175-/, 'AEROCON-SANDWICH-75-');
    const marketPrice = Number(product?.marketPrice ?? AEROCON_MARKET_PRICES[sku] ?? AEROCON_MARKET_PRICES[marketSku]);
    if (Number.isFinite(marketPrice) && marketPrice > 0) return marketPrice;
  }
  const marketPrice = Number(product?.marketPrice ?? product?.rate);
  return Number.isFinite(marketPrice) ? marketPrice : 0;
}

export function getDiscountedUnitPrice(product) {
  if (isAeroconPanelProduct(product)) {
    const sellingPrice = Number(product?.sellingPrice ?? product?.rate);
    return roundMoney(Number.isFinite(sellingPrice) ? sellingPrice : 0);
  }
  return roundMoney(getMarketUnitPrice(product) * (1 - UNIT_DISCOUNT_RATE));
}

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export const BISON_BOARDS_CATEGORY_PATH = '/categories/bison-cement-bonded-particle-boards';

// Max number of Bison Board products shown (parent + variants).
// Raise this whenever you add another Bison Board product below.
const MAX_BISON_PRODUCTS = 6;

export const INITIAL_PRODUCTS = [
  {
    id: 'aerocon-sandwich-panel',
    sku: 'AEROCON-SANDWICH-75-10FT',
    isStorefrontPrimary: true,
    name: 'Aerocon Sandwich Partition Panels',
    category: 'Aerocon Panels',
    spec: '75mm Thickness • 10ft x 2ft • Tongue & Groove',
    rate: 2100,
    marketPrice: 3000,
    coverage: 20,
    description: 'Lightweight sandwich panel with core of aerated concrete. Fast installation, fire resistant, and sound insulating. Each 10ft x 2ft panel covers 20 sq. ft.',
    tone: 'sand',
    image: '/product-images/aerocon-sandwich-panel.jpeg',
    label: 'Wall Panels',
    rating: 4.8,
    reviewCount: 34,
  },
  {
    id: 'bison-cement-board',
    sku: 'BISON-CEMENT-12',
    name: 'Cement Fiber Board',
    category: 'Bison Boards',
    spec: '12mm Heavy Grade • 8ft x 4ft Sheet',
    rate: 1408,
    coverage: 32,
    description: 'High-density cement board combining the strength of cement with the workability of wood. Termite and weather proof.',
    tone: 'stone',
    image: '/product-images/cement fiber boards/cement-fiber-board-12mm.png',
    label: 'Cement Boards',
    rating: 4.9,
    reviewCount: 52,
  },
  {
    id: 'bison-cement-board-6mm',
    sku: 'BISON-CEMENT-6',
    name: 'Cement Fiber Board - 6mm',
    category: 'Bison Boards',
    spec: '6mm Standard Grade • 8ft x 4ft Sheet',
    rate: 1024,
    coverage: 32,
    description: 'Lightweight cement-bonded board for interior partitions, wall linings, and general-purpose building applications.',
    tone: 'stone',
    image: '/product-images/cement fiber boards/cement-fiber-board-6mm.png',
  },
  {
    id: 'bison-cement-board-8mm',
    sku: 'BISON-CEMENT-8',
    name: 'Cement Fiber Board - 8mm',
    category: 'Bison Boards',
    spec: '8mm General Grade • 8ft x 4ft Sheet',
    rate: 1216,
    coverage: 32,
    description: 'Versatile cement board for durable interior walls, ceilings, and partition work in residential and commercial spaces.',
    tone: 'stone',
    image: '/product-images/cement fiber boards/cement-fiber-board-8mm.png',
  },
  {
    id: 'bison-cement-board-10mm',
    sku: 'BISON-CEMENT-10',
    name: 'Cement Fiber Board - 10mm',
    category: 'Bison Boards',
    spec: '10mm General Grade • 8ft x 4ft Sheet',
    rate: 1312,
    coverage: 32,
    description: 'Balanced cement-bonded board for ceilings, wall linings, and partitions where extra strength over 8mm is needed.',
    tone: 'stone',
    image: '/product-images/cement fiber boards/cement-fiber-board-10mm.png',
  },
  {
    id: 'bison-cement-board-12mm',
    sku: 'BISON-CEMENT-12',
    name: 'Cement Fiber Board - 12mm',
    category: 'Bison Boards',
    spec: '12mm Heavy Grade • 8ft x 4ft Sheet',
    rate: 1664,
    coverage: 32,
    description: 'Thicker cement-bonded board for applications that need a sturdy, durable sheet with reliable moisture resistance.',
    tone: 'stone',
    image: '/product-images/cement fiber boards/cement-fiber-board-12mm.png',
  },
  {
    id: 'bison-cement-board-18mm',
    sku: 'BISON-CEMENT-18',
    name: 'Cement Fiber Board - 18mm',
    category: 'Bison Boards',
    spec: '18mm Extra Heavy Grade • 8ft x 4ft Sheet',
    rate: 1856,
    coverage: 32,
    description: 'Extra-thick cement-bonded board for robust partitions and building applications requiring a heavier sheet.',
    tone: 'stone',
    image: '/product-images/cement fiber boards/cement-fiber-board-18mm.png',
  },
  {
    id: 'colour-coated-roofing-sheet',
    sku: 'ROOFING-COLOUR-045',
    name: 'Color Coated Corrugated Roofing Sheets',
    category: 'Roofing Sheets',
    spec: '0.45mm TCT • 10ft Length x 3.25ft Profile',
    rate: 1592.5,
    coverage: 32.5,
    description: 'Premium galvalume/pre-painted steel trapezoidal roof profiles. Corrosion resistant with high heat reflection.',
    tone: 'roof',
    image: '/product-images/material-3.jpg',
    label: 'Roofing',
    rating: 4.7,
    reviewCount: 29,
  },
  {
    id: 'exterior-elevation-plank',
    sku: 'ELEVATION-PLANK-8FT',
    name: 'Fiber Cement Exterior Elevation Planks',
    category: 'Elevation Planks',
    spec: '8mm Wood Grain Texture • 8ft x 6in Plank',
    rate: 272,
    coverage: 4,
    description: 'Architectural exterior facade cladding with realistic natural cedar grain. Highly durable against rain, UV, and heat.',
    tone: 'wood',
    image: '/product-images/material-4.jpg',
    label: 'Elevation',
    rating: 4.9,
    reviewCount: 41,
  },
];

function getThicknessFromSpecification(specification) {
  return String(specification || '').match(/(?:^|\D)(\d+(?:\.\d+)?)\s*mm\b/i)?.[1] || null;
}

function matchesThicknessSku(sku, thickness) {
  if (!thickness) return false;
  const escapedThickness = thickness.replace('.', '\\.');
  return new RegExp(`(?:^|\\D)${escapedThickness}(?:mm)?(?:\\D|$)`, 'i').test(sku);
}

export function mergeCatalogPrices(localProducts, databaseProducts) {
  const usedDatabaseIds = new Set();
  const reservedDatabaseIds = new Set(localProducts.flatMap((localProduct) => {
    if (!localProduct.sku) return [];
    const databaseProduct = databaseProducts.find(
      (product) => product.sku?.toLowerCase() === localProduct.sku.toLowerCase(),
    );
    return databaseProduct ? [String(databaseProduct.id)] : [];
  }));

  return localProducts.map((localProduct) => {
    let databaseProduct = localProduct.sku
      ? databaseProducts.find((product) => product.sku?.toLowerCase() === localProduct.sku.toLowerCase())
      : null;

    if (!databaseProduct && localProduct.category === 'Bison Boards') {
      const thickness = getThicknessFromSpecification(localProduct.spec);
      const candidates = databaseProducts.filter((product) => (
        !usedDatabaseIds.has(String(product.id))
        && !reservedDatabaseIds.has(String(product.id))
        && /bison|cement/i.test(product.sku || '')
        && matchesThicknessSku(product.sku, thickness)
      ));
      if (candidates.length === 1) [databaseProduct] = candidates;
    }

    if (databaseProduct) usedDatabaseIds.add(String(databaseProduct.id));

    return {
      ...localProduct,
      id: databaseProduct?.id ?? localProduct.id,
      sku: localProduct.sku || databaseProduct?.sku,
      rate: databaseProduct ? Number(databaseProduct.unitPrice) : null,
      unitPrice: databaseProduct?.unitPrice ?? null,
      unitOfMeasure: databaseProduct?.unitOfMeasure ?? 'unit',
      priceAvailable: Boolean(databaseProduct?.isActive && Number(databaseProduct.unitPrice) > 0),
      databaseProductAvailable: Boolean(databaseProduct),
      databaseProductActive: databaseProduct?.isActive === true,
    };
  });
}

export function restoreAeroconDefaultRate(products) {
  return products.map((product) => (
    product.id === 'aerocon-sandwich-panel' && Number(product.rate) === 105
      ? { ...product, rate: 85 }
      : product
  ));
}

export function ensureBisonBoardProducts(products) {
  const seenIds = new Set();
  const seenNames = new Set();
  const seenSkus = new Set();
  const uniqueProducts = products.filter((product) => {
    if (product.category !== 'Bison Boards') return true;

    const id = product.id === undefined ? '' : String(product.id);
    const name = product.name?.trim().toLowerCase() || '';
    const sku = product.sku?.trim().toLowerCase() || '';
    const sharedSkuDifferentProduct = Boolean(sku && seenSkus.has(sku) && name && !seenNames.has(name));
    if ((id && seenIds.has(id) && !sharedSkuDifferentProduct) || (name && seenNames.has(name))) return false;
    if (id) seenIds.add(id);
    if (name) seenNames.add(name);
    if (sku) seenSkus.add(sku);
    return true;
  });
  const bisonProducts = uniqueProducts.filter((product) => product.category === 'Bison Boards');

  for (const product of INITIAL_PRODUCTS.filter((item) => item.category === 'Bison Boards')) {
    if (bisonProducts.length >= MAX_BISON_PRODUCTS) break;
    const name = product.name.trim().toLowerCase();
    if (seenIds.has(String(product.id)) || seenNames.has(name)) continue;

    uniqueProducts.push(product);
    bisonProducts.push(product);
    seenIds.add(String(product.id));
    seenNames.add(name);
  }

  let hasParentProduct = false;
  return uniqueProducts.map((product) => {
    if (product.category !== 'Bison Boards') return product;
    const isBisonVariant = hasParentProduct;
    hasParentProduct = true;
    return { ...product, isBisonVariant };
  });
}

export const DEFAULT_SETTINGS = {
  phone: '919381789564',
  phone2: '919381789564',
  upi: '8317666756@upi',
  storeName: 'BuildKart Materials',
  location: 'Plot no 19, H.No. 1-121/19, Sonata Lane, Miyapur Allwin X Roads Signal, Chanda Nagar, Gachibowli - Miyapur Rd, Kondapur, Hafeezpet, Hyderabad, Telangana 500049',
  gstin: '',
};

export function readStorage(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch (error) {
    console.error(`Unable to read ${key} from browser storage.`, error);
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Unable to save ${key} to browser storage.`, error);
    return false;
  }
}

export function money(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}