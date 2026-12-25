// Regenerate public/sitemap.xml with homepage, catalogue and one
// shareable /product/<slug>--<id> URL per product in keep_products.
// Run before deploying when products are added/renamed:
//   bun scripts/generate-sitemap.mjs      (or: node scripts/generate-sitemap.mjs)
// Reads VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY from .env.local
// (anon key is read-only for keep_products). Never commit .env.local.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://thedietstorejind.in";

function loadEnv() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(join(root, ".env.local"), "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // .env.local missing — fall back to process env only.
  }
  return env;
}

// Keep in sync with src/lib/productLink.ts slugifyProductName.
function slugify(name) {
  const slug = (name || "product")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return slug || "product";
}

const xmlEscape = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const env = loadEnv();
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (.env.local)");
  process.exit(1);
}

// Page through keep_products (PostgREST caps rows per request).
const products = [];
for (let from = 0; ; from += 1000) {
  const res = await fetch(
    `${url}/rest/v1/keep_products?select=productID,productName,in_stock,stock_quantity&order=productName.asc`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Range: `${from}-${from + 999}`,
      },
    },
  );
  if (!res.ok) {
    console.error(`Supabase fetch failed: ${res.status} ${await res.text()}`);
    process.exit(1);
  }
  const rows = await res.json();
  products.push(...rows);
  if (rows.length < 1000) break;
}

const today = new Date().toISOString().slice(0, 10);
const entries = [
  { loc: `${SITE}/`, priority: "1.0" },
  { loc: `${SITE}/catalogue`, priority: "0.9" },
  ...products.map((p) => ({
    loc: `${SITE}/product/${slugify(p.productName)}--${p.productID}`,
    // In-stock products matter most for search; sold-out stay listed lower.
    priority: p.in_stock && Number(p.stock_quantity) > 0 ? "0.7" : "0.4",
  })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) => `  <url>
    <loc>${xmlEscape(e.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>${e.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;

writeFileSync(join(root, "public", "sitemap.xml"), xml);
console.log(`Wrote public/sitemap.xml with ${entries.length} URLs (${products.length} products).`);
