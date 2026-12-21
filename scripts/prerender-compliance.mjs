import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const templatePath = path.join(distDir, 'index.html');
const policiesPath = path.join(rootDir, 'src', 'data', 'policies.json');

const template = fs.readFileSync(templatePath, 'utf8');
const data = JSON.parse(fs.readFileSync(policiesPath, 'utf8'));

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderPolicyLinks() {
  return data.pages
    .map((p) => `<a href="${esc(p.path)}" style="margin-right:16px;color:#111111;">${esc(p.navLabel)}</a>`)
    .join('');
}

function renderHomeFallback() {
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: data.brandName,
    url: data.siteUrl,
    email: data.email,
    description:
      'Print Shipping, a VAROM initiative. Architectural 3D-printed lighting, deskware, and home objects made to order in India.',
    parentOrganization: {
      '@type': 'Organization',
      name: 'VAROM',
    },
    founder: [
      { '@type': 'Person', name: 'Advithya Bhardwaj' },
      { '@type': 'Person', name: 'Vanshika Bhatt' },
    ],
    areaServed: 'IN',
  };

  const fallbackBody = `<div style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:sans-serif;line-height:1.6;color:#111111;">
    <header style="border-bottom:1px solid rgba(30,30,30,0.14);padding-bottom:16px;margin-bottom:24px;">
      <p style="margin:0;font-weight:700;font-size:20px;">${esc(data.brandName)} &middot; ${esc(data.initiative)}</p>
      <nav aria-label="Primary" style="margin-top:10px;">
        <a href="/shop" style="margin-right:16px;color:#111111;">Shop All Editions</a>
        ${renderPolicyLinks()}
      </nav>
    </header>
    <main>
      <h1>Architectural 3D-printed lighting, deskware, and home objects made to order in India.</h1>
      <p>Print Shipping is a VAROM initiative founded by ${esc(data.founders)}. We craft 15 matte architectural editions across Lighting, Desk, Living, and Sets priced transparently from Rs 349 to Rs 1,699 (INR), plus custom 3D-printing quotes on demand.</p>
      <h2>Shipping &amp; Payments</h2>
      <ul>
        <li>Free prepaid shipping on orders above Rs 999 across India</li>
        <li>Flat Rs 73 prepaid shipping on orders up to Rs 999</li>
        <li>Cash on Delivery available with +Rs 35 COD fee</li>
        <li>Online payments (UPI, cards, netbanking) secured by Razorpay Standard Checkout</li>
        <li>Cancellation accepted before printing begins; approved refunds processed in 5 to 7 business days</li>
      </ul>
      <h2>Contact</h2>
      <p>Email: <a href="mailto:${esc(data.email)}">${esc(data.email)}</a> &middot; Region: ${esc(data.country)}</p>
    </main>
    <footer style="border-top:1px solid rgba(30,30,30,0.14);margin-top:32px;padding-top:16px;">
      <nav aria-label="Policies">${renderPolicyLinks()}</nav>
      <p style="font-size:13px;color:#525252;">&copy; ${new Date().getFullYear()} ${esc(data.brandName)} &middot; ${esc(data.initiative)}</p>
    </footer>
  </div>`;

  return template
    .replace(
      '</head>',
      `  <link rel="canonical" href="${esc(data.siteUrl)}/" />\n  <script type="application/ld+json">${JSON.stringify(orgJsonLd)}</script>\n  </head>`
    )
    .replace('<div id="root"></div>', `<div id="root">${fallbackBody}</div>`);
}

function renderPolicyHtml(page) {
  const factsHtml = page.facts.length
    ? `<dl style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;border-top:1px solid rgba(30,30,30,0.14);border-bottom:1px solid rgba(30,30,30,0.14);padding:20px 0;margin:24px 0;">
        ${page.facts
          .map(
            (f) =>
              `<div><dt style="font-size:12px;text-transform:uppercase;color:#5c5c5c;">${esc(f.label)}</dt><dd style="margin:4px 0 0;font-weight:600;">${esc(f.value)}</dd></div>`
          )
          .join('')}
      </dl>`
    : '';

  const sectionsHtml = page.sections
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('');
      const bullets = sec.bullets?.length
        ? `<ul>${sec.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
        : '';
      return `<section style="margin-top:28px;"><h2>${esc(sec.heading)}</h2>${paras}${bullets}</section>`;
    })
    .join('');

  const body = `<div style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:sans-serif;line-height:1.65;color:#111111;">
    <header style="border-bottom:1px solid rgba(30,30,30,0.14);padding-bottom:16px;margin-bottom:24px;">
      <p style="margin:0;font-weight:700;font-size:20px;"><a href="/" style="color:#111111;text-decoration:none;">${esc(data.brandName)}</a> &middot; ${esc(data.initiative)}</p>
      <nav aria-label="Policies" style="margin-top:10px;">
        <a href="/" style="margin-right:16px;color:#111111;">Home</a>
        <a href="/shop" style="margin-right:16px;color:#111111;">Shop</a>
        ${renderPolicyLinks()}
      </nav>
    </header>
    <main>
      <h1>${esc(page.title)}</h1>
      <p>${esc(page.lead)}</p>
      <p style="font-size:13px;color:#5c5c5c;">Last updated: ${esc(data.lastUpdated)}</p>
      ${factsHtml}
      ${sectionsHtml}
      <p style="margin-top:32px;">Support email: <a href="mailto:${esc(data.email)}">${esc(data.email)}</a></p>
    </main>
    <footer style="border-top:1px solid rgba(30,30,30,0.14);margin-top:32px;padding-top:16px;">
      <nav aria-label="Footer policies">${renderPolicyLinks()}</nav>
      <p style="font-size:13px;color:#525252;">&copy; ${new Date().getFullYear()} ${esc(data.brandName)} &middot; ${esc(data.initiative)}</p>
    </footer>
  </div>`;

  const canonical = `${data.siteUrl}${page.path}`;
  return template
    .replace(/<title>.*?<\/title>/, `<title>${esc(page.title)} | ${esc(data.brandName)}</title>`)
    .replace(
      /<meta name="description" content=".*?" \/>/,
      `<meta name="description" content="${esc(page.description)}" />`
    )
    .replace('</head>', `  <link rel="canonical" href="${esc(canonical)}" />\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

fs.writeFileSync(templatePath, renderHomeFallback(), 'utf8');
for (const page of data.pages) {
  const dir = path.join(distDir, page.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), renderPolicyHtml(page), 'utf8');
}

console.log(`Prerendered home fallback and ${data.pages.length} compliance pages.`);
