import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://print-shipping.pages.dev';
const OUT_DIR = path.resolve(process.cwd(), 'shopify');
const OUT_CSV = path.join(OUT_DIR, 'print-shipping-products.csv');

const HEADERS = [
  'Handle',
  'Title',
  'Body (HTML)',
  'Vendor',
  'Type',
  'Tags',
  'Published',
  'Option1 Name',
  'Option1 Value',
  'Variant SKU',
  'Variant Grams',
  'Variant Inventory Tracker',
  'Variant Inventory Qty',
  'Variant Inventory Policy',
  'Variant Fulfillment Service',
  'Variant Price',
  'Variant Compare At Price',
  'Variant Requires Shipping',
  'Variant Taxable',
  'Image Src',
  'Image Position',
  'Image Alt Text',
  'Gift Card',
  'SEO Title',
  'SEO Description',
  'Variant Weight Unit',
  'Collection',
  'Status',
];

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function skuPart(name) {
  return String(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function loadProducts() {
  const localJson = process.argv[2];
  if (localJson && fs.existsSync(localJson)) {
    const raw = fs.readFileSync(localJson, 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    return parsed.products || parsed;
  }
  const res = await fetch(`${SITE_ORIGIN}/api/products`);
  if (!res.ok) throw new Error(`Failed to fetch catalog: HTTP ${res.status}`);
  const parsed = await res.json();
  return parsed.products;
}

const products = await loadProducts();
if (!Array.isArray(products) || products.length === 0) {
  throw new Error('No products found to export.');
}

const rows = [HEADERS.map(csvCell).join(',')];
let variantCount = 0;

for (const p of products) {
  const variants =
    Array.isArray(p.variants) && p.variants.length > 0
      ? p.variants
      : [{ name: 'Standard', hex: '#181818' }];

  const tags = [
    p.category,
    p.material,
    `print-hours:${p.printHours}`,
    'made-to-order',
    'print-shipping',
    p.featured ? 'featured' : null,
    p.showcaseSlot ? `showcase-${p.showcaseSlot}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const bodyHtml = [
    `<p>${escapeHtml(p.description)}</p>`,
    '<ul>',
    `<li><strong>Material:</strong> ${escapeHtml(p.material)}</li>`,
    `<li><strong>Dimensions:</strong> ${escapeHtml(p.dimensionsCm)}</li>`,
    `<li><strong>Weight:</strong> ${escapeHtml(p.weightGrams)} g</li>`,
    `<li><strong>Layer height:</strong> ${escapeHtml(p.layerHeightMm)} mm</li>`,
    `<li><strong>Studio print time:</strong> ${escapeHtml(p.printHours)} hrs</li>`,
    '</ul>',
  ].join('');

  const imageSrc = p.imageUrl.startsWith('http') ? p.imageUrl : `${SITE_ORIGIN}${p.imageUrl}`;

  variants.forEach((v, idx) => {
    const isFirst = idx === 0;
    const sku = `PS-${skuPart(p.slug)}-${skuPart(v.name)}`;
    const row = [
      p.slug,
      isFirst ? p.name : '',
      isFirst ? bodyHtml : '',
      isFirst ? 'Print Shipping' : '',
      isFirst ? p.category : '',
      isFirst ? tags : '',
      isFirst ? 'TRUE' : '',
      isFirst ? 'Finish' : '',
      v.name,
      sku,
      p.weightGrams,
      'shopify',
      p.stock,
      'deny',
      'manual',
      Number(p.priceInr).toFixed(2),
      p.comparePriceInr ? Number(p.comparePriceInr).toFixed(2) : '',
      'TRUE',
      'TRUE',
      isFirst ? imageSrc : '',
      isFirst ? '1' : '',
      isFirst ? `${p.name} by Print Shipping` : '',
      isFirst ? 'FALSE' : '',
      isFirst ? `${p.name} | Print Shipping` : '',
      isFirst ? p.shortDesc : '',
      'g',
      isFirst ? p.category : '',
      isFirst ? 'active' : '',
    ];
    rows.push(row.map(csvCell).join(','));
    variantCount += 1;
  });
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_CSV, `${rows.join('\n')}\n`, 'utf8');
console.log(`Exported ${products.length} products (${variantCount} variants) to ${OUT_CSV}`);
