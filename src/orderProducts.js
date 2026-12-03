import { AEROCON_50_VARIANTS, AEROCON_75_VARIANTS, AEROCON_VARIANTS } from './aeroconProducts.js';

export function orderProductSlug(product) {
  const sku = String(product.sku || '');
  const parsed = optionFromSpecification(product);
  if (product.category === 'Aerocon Panels') {
    const thickness = product.thickness || parsed.thickness || product.name?.match(/\b(50|75)mm\b/i)?.[0]
      || (sku.match(/-(50|75)-/)?.[1] ? `${sku.match(/-(50|75)-/)[1]}mm` : '75mm');
    const length = product.dimensions?.match(/^(\d+)ft/)?.[1]
      || parsed.dimensions.match(/^(\d+)ft/)?.[1]
      || sku.match(/-(8|9|10)FT$/)?.[1]
      || '8';
    return `aerocon-sandwich-partition-panel-${thickness}-${length}ft`;
  }
  const name = String(product.name || '').toLowerCase();
  if (product.category === 'Bison Boards') {
    const thickness = product.thickness || parsed.thickness || name.match(/\b(6|8|10|12|18)mm\b/)?.[0] || '12mm';
    return `cement-board-${thickness.toLowerCase()}`;
  }
  if (product.category === 'Roofing Sheets') return 'colour-coated-roofing-sheet';
  if (product.category === 'Elevation Planks') return 'exterior-elevation-plank';
  return String(product.id || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function optionFromSpecification(product) {
  const spec = String(product.spec || product.specification || '');
  const thickness = spec.match(/\b(\d+(?:\.\d+)?\s*mm)\b/i)?.[1]?.replace(/\s+/g, '') || '';
  const dimensions = spec.match(/\b\d+\s*ft\s*[x×]\s*\d+(?:\.\d+)?\s*(?:ft|in)\b/i)?.[0]
    ?.replace(/\s*[x×]\s*/i, ' x ') || '';
  return { thickness, dimensions };
}

export function orderProductDetails(product, preselected = {}, catalogProducts = []) {
  const productName = product?.name || 'Cement Board';
  const category = product?.category || 'Bison Boards';
  const detected = optionFromSpecification(product || {});
  const aerocon = category === 'Aerocon Panels';
  const aeroconVariants = [...AEROCON_50_VARIANTS, ...AEROCON_75_VARIANTS];
  const seenProducts = new Set();
  const relatedProducts = [product, ...catalogProducts].filter((candidate) => {
    if (candidate?.category !== category) return false;
    const key = String(candidate.sku || candidate.id);
    if (seenProducts.has(key)) return false;
    seenProducts.add(key);
    return true;
  });
  const thickness = preselected.thickness || product?.thickness || detected.thickness
    || (aerocon ? productName.match(/\b(50|75)mm\b/i)?.[0] : '')
    || (category === 'Bison Boards' ? productName.match(/\b(6|8|10|12|18)mm\b/i)?.[0] : '')
    || '';
  const dimensions = preselected.size || product?.dimensions || detected.dimensions
    || (aerocon ? aeroconVariants.find((variant) => variant.sku === product?.sku)?.dimensions : '')
    || '';

  if (aerocon) {
    const thicknessOptions = AEROCON_VARIANTS.map((variant) => variant.thickness);
    const sizes = aeroconVariants
      .filter((variant) => variant.thickness === thickness)
      .map((variant) => variant.dimensions.replace(' × ', ' x '));
    return {
      productName,
      productId: product?.id,
      category,
      thickness,
      size: dimensions.replace(' × ', ' x '),
      thicknessOptions,
      sizeOptions: [...new Set(sizes)],
      optionLabel: 'Panel size',
      productChoices: relatedProducts.map((item) => {
        const options = optionFromSpecification(item);
        const productThickness = item.thickness || options.thickness || item.name?.match(/\b(50|75)mm\b/i)?.[0];
        const productSize = item.dimensions || options.dimensions;
        return { id: item.id, sku: item.sku, thickness: productThickness, size: productSize?.replace(' × ', ' x ') };
      }),
    };
  }

  if (category === 'Bison Boards') {
    return {
      productName,
      productId: product?.id,
      category,
      thickness,
      size: '8 x 4 feet',
      thicknessOptions: [...new Set([
        ...['6mm', '8mm', '10mm', '12mm', '18mm'],
        thickness,
      ].filter(Boolean))],
      sizeOptions: ['8 x 4 feet'],
      optionLabel: 'Size',
      productChoices: relatedProducts.map((item) => {
        const options = optionFromSpecification(item);
        return {
          id: item.id,
          sku: item.sku,
          thickness: item.thickness || options.thickness || item.name?.match(/\b(6|8|10|12|18)mm\b/i)?.[0],
          size: '8 x 4 feet',
        };
      }),
    };
  }

  if (category === 'Roofing Sheets') {
    const customLength = /custom length/i.test(product?.spec || product?.specification || '');
    return {
      productName,
      productId: product?.id,
      category,
      thickness: detected.thickness || '0.45mm',
      size: preselected.size || (customLength ? '10' : detected.dimensions || '10ft length x 3.25ft profile'),
      thicknessOptions: [detected.thickness || '0.45mm'],
      sizeOptions: customLength ? [] : [detected.dimensions || '10ft length x 3.25ft profile'],
      optionLabel: customLength ? 'Requested length (feet)' : 'Length and profile',
      sizeInputType: customLength ? 'number' : 'text',
      productChoices: relatedProducts.map((item) => ({ id: item.id, sku: item.sku })),
    };
  }

  return {
    productName,
    productId: product?.id,
    category,
    thickness: detected.thickness || '8mm',
    size: preselected.size || '8ft x 6in · wood grain finish',
    thicknessOptions: [detected.thickness || '8mm'],
    sizeOptions: ['8ft x 6in · wood grain finish'],
    optionLabel: 'Length and finish',
    productChoices: relatedProducts.map((item) => ({ id: item.id, sku: item.sku })),
  };
}

export function isOrderProduct(product) {
  return ['Aerocon Panels', 'Bison Boards', 'Roofing Sheets', 'Elevation Planks'].includes(product?.category);
}
