// Prerender static HTML for every product (and the catalogue) after `vite build`.
//
// Why: the site is a SPA on GitHub Pages. Without a real file at
// /product/<slug>--<id>/, GitHub Pages serves 404.html with a 404 status and
// the generic home-page meta, so product pages cannot be indexed properly.
// This writes dist/product/<slug>--<id>/index.html (served with 200) with
// per-product title/description/canonical/OG/Twitter meta, Product +
// BreadcrumbList JSON-LD, and crawlable fallback content with real links
// inside #root. React replaces that fallback on load (createRoot), so the
// interactive page is unchanged. It also refreshes dist/sitemap.xml.
//
// Run: node scripts/prerender-products.mjs   (after vite build)
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY from the environment or
// .env.local (anon key is read-only for keep_products). Fails the build if
// products cannot be fetched, so a broken deploy never replaces the live site.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const SITE = "https://thedietstorejind.in";
const STORE = "The Diet Store Jind";

function loadEnv() {
  const env = { ...process.env };
  for (const name of [".env.local", ".env"]) {
    const path = join(root, name);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && !env[match[1]]) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

// Keep in sync with src/lib/productLink.ts and scripts/generate-sitemap.mjs.
function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}
const productPath = (p) => `/product/${slugify(p.name) || "product"}--${p.id}`;

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const text = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const truncate = (v, max) => (v.length <= max ? v : `${v.slice(0, max - 1).trimEnd()}…`);
const inr = (v) => `₹${Number(v).toLocaleString("en-IN")}`;
const jsonLd = (data) =>
  `<script type="application/ld+json" id="product-jsonld">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

function setMeta(html, attr, key, value) {
  const pattern = new RegExp(`(<meta ${attr}="${key}"\s+content=")[^"]*(")`);
  if (pattern.test(html)) return html.replace(pattern, `$1${esc(value)}$2`);
  return html.replace("</head>", `    <meta ${attr}="${key}" content="${esc(value)}" />\n  </head>`);
}

function renderPage(template, { title, description, canonical, image, type, fallback, schema }) {
  let html = template.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:type", type);
  html = setMeta(html, "property", "og:url", canonical);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  if (image) {
    html = setMeta(html, "property", "og:image", image);
    html = setMeta(html, "name", "twitter:image", image);
  }
  html = html.replace(/\s*<link rel="canonical"[^>]*>/, "");
  const extra = [`    <link rel="canonical" href="${esc(canonical)}" />`];
  if (schema) extra.push(`    ${jsonLd(schema)}`);
  html = html.replace("</head>", `${extra.join("\n")}\n  </head>`);
  if (!/<div id="root">\s*<\/div>/.test(html)) {
    throw new Error('dist/index.html has no empty <div id="root"></div> to prerender into');
  }
  return html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${fallback}</div>`);
}

const nav = `<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/catalogue">Catalogue</a></nav>`;
const shell = (inner) =>
  `<main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;line-height:1.6">${nav}${inner}</main>`;

function productPage(template, product, related) {
  const path = productPath(product);
  const canonical = `${SITE}${path}`;
  const name = text(product.name);
  const brand = text(product.brand);
  const price = Number(product.price);
  const mrp = Number(product.mrp);
  const description = truncate(
    text(product.description) ||
      `Buy ${name}${brand ? ` by ${brand}` : ""} at ${STORE} for ${inr(price)}. 100% genuine supplements with fast delivery in Jind, Haryana.`,
    160,
  );
  const image = text(product.image_url) || undefined;
  const inStock = Number(product.stock) > 0;
  const details = [
    ["Brand", brand],
    ["Category", text(product.category)],
    ["Weight", text(product.size)],
    ["Servings", text(product.flavour)],
  ].filter(([, value]) => value);
  const relatedLinks = related
    .map((p) => `<li><a href="${productPath(p)}">${esc(text(p.name))}</a> — ${inr(p.price)}</li>`)
    .join("");
  const fallback = shell(
    `<h1>${esc(name)}</h1>` +
      (image ? `<img src="${esc(image)}" alt="${esc(name)}" width="480" />` : "") +
      `<p><strong>${inr(price)}</strong>${mrp > price ? ` <s>${inr(mrp)}</s>` : ""} · ${inStock ? "In stock" : "Out of stock"} at ${STORE}, Jind.</p>` +
      (text(product.description) ? `<p>${esc(text(product.description))}</p>` : "") +
      (details.length
        ? `<dl>${details.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`
        : "") +
      `<p><a href="/catalogue">Browse the full supplement catalogue</a></p>` +
      (relatedLinks ? `<h2>Related products</h2><ul>${relatedLinks}</ul>` : ""),
  );
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${canonical}#product`,
        name,
        description,
        ...(image ? { image: [image] } : {}),
        sku: text(product.sku) || String(product.id),
        ...(text(product.category) ? { category: text(product.category) } : {}),
        ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
        offers: {
          "@type": "Offer",
          url: canonical,
          priceCurrency: "INR",
          price,
          availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@type": "Organization", name: STORE, url: SITE },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Catalogue", item: `${SITE}/catalogue` },
          { "@type": "ListItem", position: 3, name, item: canonical },
        ],
      },
    ],
  };
  return {
    path,
    html: renderPage(template, {
      title: `${name} — ${STORE}`,
      description,
      canonical,
      image,
      type: "product",
      fallback,
      schema,
    }),
  };
}

const clean = (v) => text(String(v ?? "").replace(/_x000d_/gi, " ")); function normaliseRow(row) { const stockQuantity = Math.max(0, Math.floor(Number(row.stock_quantity ?? 0) || 0)); return { id: String(row.productID ?? ""), name: clean(row.productName), brand: clean(row.brandName), category: clean(row.categoryName), description: row.description ?? row.shortDescription ?? row.longDescription ?? "", price: Number(String(row["100475-The Diet Store-Price"] ?? "").replace(/[^0-9.]/g, "")) || undefined, mrp: Number(String(row["100475-The Diet Store-MRP"] ?? "").replace(/[^0-9.]/g, "")) || undefined, stock: row.in_stock === true && stockQuantity > 0 ? stockQuantity : 0, image_url: row.all_images_url?.match(/https?:\/\/[^\s,;|"'\[\]]+/)?.[0], size: row.weight, flavour: row.servings, sku: row.sku }; } async function fetchProducts() {
  const env = loadEnv();
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY");
  const fields = "*"; // select=* avoids breaking if optional columns are renamed
  const products = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(
      `${url}/rest/v1/keep_products?select=${fields}&order=productName.asc&limit=1000&offset=${offset}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!res.ok) throw new Error(`Supabase fetch failed: ${res.status} ${await res.text()}`);
    const page = await res.json();
    products.push(...page.map(normaliseRow));
    if (page.length < 1000) return products;
  }
}

const templatePath = join(dist, "index.html");
if (!existsSync(templatePath)) throw new Error("dist/index.html not found — run vite build first");
const template = readFileSync(templatePath, "utf8");
const products = (await fetchProducts()).filter((p) => p.id && text(p.name));
if (!products.length) throw new Error("No products returned; refusing to deploy without prerendered pages");

for (const product of products) {
  const related = products
    .filter((p) => p.id !== product.id && p.category && p.category === product.category)
    .slice(0, 8);
  const { path, html } = productPage(template, product, related);
  const dir = join(dist, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html);
}

// Catalogue: real links to every product, crawlable without JavaScript.
const catalogueLinks = products
  .map((p) => `<li><a href="${productPath(p)}">${esc(text(p.name))}</a> — ${inr(p.price)}</li>`)
  .join("");
mkdirSync(join(dist, "catalogue"), { recursive: true });
writeFileSync(
  join(dist, "catalogue", "index.html"),
  renderPage(template, {
    title: `Supplement Catalogue — ${STORE}`,
    description: `Browse ${products.length} genuine supplements at ${STORE}, Jind: whey protein, creatine, mass gainers, pre-workout and more at the best prices.`,
    canonical: `${SITE}/catalogue`,
    type: "website",
    fallback: shell(`<h1>Supplement Catalogue</h1><ul>${catalogueLinks}</ul>`),
  }),
);

// Fresh sitemap in dist, so new products are listed without a manual step.
const today = new Date().toISOString().slice(0, 10);
const staticRoutes = ["/", "/catalogue", "/about", "/contact", "/faq", "/shipping", "/returns", "/privacy", "/terms"];
const urls = [
  ...staticRoutes.map((path) => ({ loc: `${SITE}${path}`, lastmod: today })),
  ...products.map((p) => ({
    loc: `${SITE}${productPath(p)}`,
    lastmod: text(p.updated_at).slice(0, 10) || today,
  })),
];
writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`,
);

console.log(`Prerendered ${products.length} product pages + catalogue; sitemap has ${urls.length} URLs.`);
