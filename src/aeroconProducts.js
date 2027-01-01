export const AEROCON_CATEGORY_PATH = '/categories/aerocon-sandwich-partition-panels';

export const AEROCON_VARIANTS = [
  {
    slug: 'aerocon-sandwich-partition-panel-75mm',
    name: 'Aerocon Sandwich Partition Panel – 75mm',
    thickness: '75mm',
    sku: 'AEROCON-SANDWICH-75-10FT',
    image: '/product-images/75mm/aerocon-75mm.png',
    dimensions: '10ft × 2ft',
    coverage: 20,
    rate: 2100,
    marketPrice: 3000,
  },
  {
    slug: 'aerocon-sandwich-partition-panel-50mm',
    name: 'Aerocon Sandwich Partition Panel – 50mm',
    thickness: '50mm',
    sku: 'AEROCON-SANDWICH-50',
    image: '/product-images/50mm/aerocon-50mm.png',
    dimensions: '10ft × 2ft',
    coverage: 20,
    rate: 1700,
    marketPrice: 2450,
    description: 'The 10ft 50mm panel suits longer, uninterrupted partition sections and can reduce the number of joins across a wall. Its lightweight aerated-concrete core offers fire resistance and sound insulation, with 20 SFT covered per piece.',
  },
];

export const AEROCON_75_VARIANTS = [
  {
    sku: 'AEROCON-SANDWICH-75-10FT',
    id: 'aerocon-sandwich-partition-panel-75mm-10ft',
    name: 'Aerocon Sandwich Partition Panel – 10ft',
    thickness: '75mm',
    dimensions: '10ft × 2ft',
    coverage: 20,
    price: 2100,
    marketPrice: 3000,
    image: '/product-images/75mm/aerocon-75mm.png',
    path: '/products/aerocon-sandwich-partition-panel-75mm-10ft',
    description: 'The 10ft panel suits longer, uninterrupted partition sections and can reduce the number of joins across a wall. Its lightweight 75mm aerated-concrete core offers fire resistance and sound insulation, with 20 SFT covered per piece.',
  },
  {
    sku: 'AEROCON-SANDWICH-75-9FT',
    id: 'aerocon-sandwich-partition-panel-75mm-9ft',
    name: 'Aerocon Sandwich Partition Panel – 9ft',
    thickness: '75mm',
    dimensions: '9ft × 2ft',
    coverage: 18,
    price: 1890,
    marketPrice: 2700,
    image: '/product-images/75mm/aerocon-75mm.png',
    path: '/products/aerocon-sandwich-partition-panel-75mm-9ft',
    description: 'Use the 9ft panel for taller partition runs with fewer joints along the wall. The lightweight 75mm aerated-concrete construction provides fire resistance and sound insulation, and each 9ft × 2ft piece covers 18 SFT.',
  },
  {
    sku: 'AEROCON-SANDWICH-75-8FT',
    id: 'aerocon-sandwich-partition-panel-75mm-8ft',
    name: 'Aerocon Sandwich Partition Panel – 8ft',
    thickness: '75mm',
    dimensions: '8ft × 2ft',
    coverage: 16,
    price: 1680,
    marketPrice: 2400,
    image: '/product-images/75mm/aerocon-75mm.png',
    path: '/products/aerocon-sandwich-partition-panel-75mm-8ft',
    description: 'A perfect choice for strong and durable partition walls in residential and commercial spaces. The 75mm lightweight aerated-concrete panel offers excellent fire resistance and sound insulation, making it ideal for creating comfortable and reliable room partitions. Each 8ft × 2ft panel covers 16 sq. ft., ensuring easy installation and efficient space planning.',
  },
];

export const AEROCON_50_VARIANTS = [
  {
    sku: 'AEROCON-SANDWICH-50-10FT',
    id: 'aerocon-sandwich-partition-panel-50mm-10ft',
    name: 'Aerocon Sandwich Partition Panel – 10ft',
    thickness: '50mm',
    dimensions: '10ft × 2ft',
    coverage: 20,
    price: 1700,
    marketPrice: 2450,
    image: '/product-images/50mm/aerocon-50mm.png',
    path: '/products/aerocon-sandwich-partition-panel-50mm-10ft',
    description: 'The 10ft 50mm panel suits longer, uninterrupted partition sections and can reduce the number of joins across a wall. Its lightweight aerated-concrete core offers fire resistance and sound insulation, with 20 SFT covered per piece.',
  },
  {
    sku: 'AEROCON-SANDWICH-50-9FT',
    id: 'aerocon-sandwich-partition-panel-50mm-9ft',
    name: 'Aerocon Sandwich Partition Panel – 9ft',
    thickness: '50mm',
    dimensions: '9ft × 2ft',
    coverage: 18,
    price: 1530,
    marketPrice: 2205,
    image: '/product-images/50mm/aerocon-50mm.png',
    path: '/products/aerocon-sandwich-partition-panel-50mm-9ft',
    description: 'Use the 9ft 50mm panel for taller partition runs with fewer joints along the wall. The lightweight aerated-concrete construction provides fire resistance and sound insulation, and each 9ft × 2ft piece covers 18 SFT.',
  },
  {
    sku: 'AEROCON-SANDWICH-50-8FT',
    id: 'aerocon-sandwich-partition-panel-50mm-8ft',
    name: 'Aerocon Sandwich Partition Panel – 8ft',
    thickness: '50mm',
    dimensions: '8ft × 2ft',
    coverage: 16,
    price: 1360,
    marketPrice: 1960,
    image: '/product-images/50mm/aerocon-50mm.png',
    path: '/products/aerocon-sandwich-partition-panel-50mm-8ft',
    description: 'An ideal solution for lightweight and space-efficient interior partitions. The 50mm aerated-concrete panel provides reliable fire resistance and sound insulation while maximizing usable space. Perfect for residential and commercial applications, each 8ft × 2ft panel covers 16 sq. ft., making installation and area planning simple and convenient.',
  },
];

function hasThickness(product, thickness) {
  const searchText = `${product.name} ${product.spec}`;
  const escapedThickness = thickness.replace(/mm$/i, '').replace('.', '\\.');
  return new RegExp(`(^|[^\\d])${escapedThickness}\\s*mm\\b`, 'i').test(searchText);
}

function hasDimensions(product, dimensions) {
  const length = dimensions.match(/[\d.]+/)[0];
  const searchText = `${product.name} ${product.spec}`;
  return new RegExp(`(^|[^\\d])${length}\\s*ft\\s*[×x]\\s*2\\s*ft\\b`, 'i').test(searchText);
}

function findAeroconVariantSource(products, sku, thickness, dimensions, databasePricesOnly) {
  const legacySku = sku.replace('-75-', '-175-');
  return products.find((product) => product.sku === sku || product.sku === legacySku)
    || (!databasePricesOnly
      ? products.find((product) => (
        /aerocon/i.test(product.category || '')
        && hasThickness(product, thickness)
        && (!dimensions || hasDimensions(product, dimensions))
      ))
      : null);
}

export function getAerocon75Variants(products, databasePricesOnly = false) {
  return AEROCON_75_VARIANTS.map((variant) => {
    const source = findAeroconVariantSource(
      products,
      variant.sku,
      variant.thickness,
      variant.dimensions,
      databasePricesOnly,
    );
    const coverage = variant.coverage;
    const rate = source ? Number(source.rate) : databasePricesOnly ? null : variant.price;
    const priceAvailable = Number.isFinite(rate) && rate > 0 && Number.isFinite(coverage) && coverage > 0
      && (!databasePricesOnly || source?.isActive === true);

    return {
      ...source,
      id: source?.sku ? source.id : variant.id,
      sku: variant.sku,
      name: variant.name,
      category: 'Aerocon Panels',
      thickness: variant.thickness,
      dimensions: variant.dimensions,
      path: variant.path,
      spec: `Dimensions: ${variant.dimensions} · Area: ${coverage} SFT`,
      description: variant.description,
      image: variant.image,
      marketPrice: variant.marketPrice,
      sellingPrice: priceAvailable ? rate : null,
      tone: source?.tone || 'sand',
      label: 'Wall Panels',
      rating: source?.rating,
      reviewCount: source?.reviewCount,
      rate: priceAvailable ? rate : null,
      coverage: priceAvailable ? coverage : null,
      priceAvailable,
      databaseProductAvailable: databasePricesOnly ? Boolean(source) : undefined,
      databaseProductActive: databasePricesOnly ? source?.isActive === true : undefined,
    };
  });
}

export function getAerocon50Variants(products, databasePricesOnly = false) {
  return AEROCON_50_VARIANTS.map((variant) => {
    const isBase50Sku = variant.sku === 'AEROCON-SANDWICH-50-8FT';
    const source = findAeroconVariantSource(
      products,
      variant.sku,
      variant.thickness,
      variant.dimensions,
      databasePricesOnly,
    )
      || (databasePricesOnly && isBase50Sku
        ? products.find((product) => product.sku === 'AEROCON-SANDWICH-50')
        : null);
    const rate = source ? Number(source.rate) : databasePricesOnly ? null : variant.price;
    const coverage = variant.coverage;
    const priceAvailable = Number.isFinite(rate) && rate > 0 && Number.isFinite(coverage) && coverage > 0
      && (!databasePricesOnly || source?.isActive === true);

    return {
      ...source,
      id: source?.sku ? source.id : variant.id,
      sku: variant.sku,
      name: variant.name,
      category: 'Aerocon Panels',
      thickness: variant.thickness,
      dimensions: variant.dimensions,
      path: variant.path,
      spec: `Dimensions: ${variant.dimensions} · Area: ${coverage} SFT`,
      description: variant.description,
      image: variant.image,
      marketPrice: variant.marketPrice,
      sellingPrice: priceAvailable ? rate : null,
      tone: source?.tone || 'sand',
      label: source?.label || 'Wall Panels',
      rating: source?.rating,
      reviewCount: source?.reviewCount,
      rate: priceAvailable ? rate : null,
      coverage: priceAvailable ? coverage : null,
      priceAvailable,
      databaseProductAvailable: databasePricesOnly ? Boolean(source) : undefined,
      databaseProductActive: databasePricesOnly ? source?.isActive === true : undefined,
    };
  });
}

export function getAeroconVariants(products, databasePricesOnly = false) {
  return AEROCON_VARIANTS.map((variant) => {
    const source = variant.thickness === '75mm'
      ? getAerocon75Variants(products, databasePricesOnly).find((item) => item.sku === 'AEROCON-SANDWICH-75-10FT')
      : findAeroconVariantSource(
        products,
        'AEROCON-SANDWICH-50-10FT',
        variant.thickness,
        variant.dimensions,
        databasePricesOnly,
      ) || findAeroconVariantSource(
        products,
        variant.sku,
        variant.thickness,
        variant.dimensions,
        databasePricesOnly,
      );
    const rate = Number(databasePricesOnly ? source?.rate : variant.rate ?? source?.rate);
    const coverage = Number(variant.coverage ?? source?.coverage);
    const priceAvailable = Number.isFinite(rate) && rate > 0 && Number.isFinite(coverage) && coverage > 0
      && (!databasePricesOnly || source?.isActive === true);

    return {
      ...source,
      id: source?.id || variant.slug,
      sku: source?.sku || variant.sku,
      name: variant.name,
      category: 'Aerocon Panels',
      thickness: variant.thickness,
      dimensions: variant.dimensions,
      spec: source?.spec || `${variant.thickness} thickness`,
      description: variant.description || source?.description || '',
      image: variant.image,
      marketPrice: variant.marketPrice || source?.marketPrice,
      sellingPrice: priceAvailable ? rate : null,
      tone: source?.tone || 'sand',
      label: 'Aerocon Panels',
      rate: priceAvailable ? rate : null,
      coverage: priceAvailable ? coverage : null,
      priceAvailable,
      databaseProductAvailable: databasePricesOnly ? Boolean(source) : undefined,
      databaseProductActive: databasePricesOnly ? source?.isActive === true : undefined,
      path: `/products/${variant.slug}`,
    };
  });
}

export function getAeroconRoute(pathname) {
  if (pathname === AEROCON_CATEGORY_PATH) return { type: 'category' };

  const sizeVariant = [...AEROCON_75_VARIANTS, ...AEROCON_50_VARIANTS].find((item) => (
    pathname === item.path || pathname === item.path.replace('-75mm-', '-175mm-')
  ));
  if (sizeVariant) return { type: 'size-detail', sku: sizeVariant.sku };

  if (pathname === '/products/aerocon-sandwich-partition-panel-175mm') {
    return { type: 'size-list', slug: AEROCON_VARIANTS[0].slug };
  }

  const variant = AEROCON_VARIANTS.find((item) => pathname === `/products/${item.slug}`);
  if (!variant) return null;
  return variant.thickness === '75mm' || variant.thickness === '50mm'
    ? { type: 'size-list', slug: variant.slug }
    : { type: 'product', slug: variant.slug };
}

export function isAeroconSizeVariant(product) {
  return product.sku?.startsWith('AEROCON-SANDWICH-75-')
    || product.sku?.startsWith('AEROCON-SANDWICH-175-')
    || product.sku?.startsWith('AEROCON-SANDWICH-50-')
    || false;
}