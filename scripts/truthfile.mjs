#!/usr/bin/env node
/* truthfile: pulls a Shopify store's live catalogue into one JSON file that concepts must cite from.

   Usage:
     node truthfile.mjs <store-domain> --handles h1,h2,h3 [--out .truth/name.json] [--brand name] [--currency ₹]
     node truthfile.mjs <store-domain> --collection all [--limit 250]
     node truthfile.mjs --input products.json [--brand name] [--domain example.com]   (offline: a saved /products.json)

   Why this exists: guessing which products a brand sells takes rounds of correction.
   Pulling the catalogue should be step one, and it should be machine-pulled, not remembered.
   Every price, size and product name in a deliverable must trace back to this file or it does not ship.

   It reads the public Shopify storefront endpoints (/products/<handle>.json and
   /collections/<handle>/products.json). No token is needed.

   Output is deliberately flat: factcheck.mjs reads the `facts` block and nothing else. */

import fs from "fs";
import path from "path";

const args = process.argv.slice(2);
const HELP = `truthfile: pull a store's live catalogue into a truth file

  node truthfile.mjs <store-domain> --handles h1,h2 [--out path] [--brand name] [--currency ₹]
  node truthfile.mjs <store-domain> --collection all [--limit 250]
  node truthfile.mjs --input saved-products.json [--domain example.com] [--brand name]

Options
  --handles     comma-separated product handles to pull
  --collection  collection handle to pull ("all" for the whole catalogue)
  --limit       products per collection pull (default 250)
  --input       read a saved products JSON ({products:[...]} or {product:{...}}) instead of fetching
  --out         output path (default .truth/<brand>.json)
  --brand       brand label stored in the file (default: first part of the domain)
  --currency    currency symbol used in reports and by factcheck (default ₹)

Exit codes: 0 ok, 1 usage error, 2 one or more handles missing.`;

if (!args.length || args.includes("--help") || args.includes("-h")) {
  console.log(HELP);
  process.exit(args.length ? 0 : 1);
}

const flag = (n, d = null) => {
  const i = args.indexOf("--" + n);
  return i > -1 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};
const input = flag("input");
const domain = input ? flag("domain", "example.com") : args[0];
if (!domain || domain.startsWith("--")) {
  console.error(HELP);
  process.exit(1);
}
const base = domain.startsWith("http") ? domain.replace(/\/$/, "") : `https://${domain}`;
const CUR = flag("currency", "₹");
const UA = { headers: { "User-Agent": "Mozilla/5.0 (truthfile)" } };

const getJSON = async (url) => {
  const r = await fetch(url, UA);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

// pull
let raw = [];
const handles = flag("handles");
const collection = flag("collection");
let source;

if (input) {
  const d = JSON.parse(fs.readFileSync(input, "utf8"));
  raw = d.products || (d.product ? [d.product] : Array.isArray(d) ? d : []);
  source = `file:${path.basename(input)}`;
  console.error(`  read    ${raw.length} products from ${input}`);
} else if (handles) {
  source = "handles";
  for (const h of handles.split(",").map((s) => s.trim()).filter(Boolean)) {
    try {
      const d = await getJSON(`${base}/products/${h}.json`);
      raw.push(d.product);
      console.error(`  pulled  ${h}`);
    } catch (e) {
      console.error(`  MISSING ${h}  (${e.message})`);
      raw.push({ __missing: h });
    }
  }
} else if (collection) {
  source = `collection:${collection}`;
  const lim = flag("limit", "250");
  const d = await getJSON(`${base}/collections/${collection}/products.json?limit=${lim}`);
  raw = d.products;
  console.error(`  pulled  ${raw.length} products from /${collection}`);
} else {
  console.error("need --handles, --collection or --input");
  process.exit(1);
}

const missing = raw.filter((p) => p.__missing).map((p) => p.__missing);
raw = raw.filter((p) => p && !p.__missing);
if (!raw.length) {
  console.error("no products found");
  process.exit(2);
}

// specs out of the description
// Size charts and fibre content often live in body_html, not in the variant data.
// Missing that makes a size printed on the brand's own page look unverifiable.
const plain = (h) =>
  (h || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;|&#34;/g, '"').replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

const readSpecs = (body) => {
  const t = plain(body);
  const dimensions = [];
  // Matches size-chart lines like: Single: 60"(W) x 90"(L)  or  Pillow: 18"(W) x 28"(L) x 2"(H)
  const re = /([A-Za-z][A-Za-z ()]{2,40}?):\s*(\d+)"\s*\(W\)\s*x\s*(\d+)"\s*\(L\)(?:\s*x\s*(\d+)"\s*\(H\))?/g;
  for (const m of t.matchAll(re)) {
    const label = m[1].replace(/^[A-Z]\)\s*/, "").replace(/^\(H\)\s*/, "").trim();
    const [w, l] = [+m[2], +m[3]];
    dimensions.push({ label, w, l, h: m[4] ? +m[4] : null, sqin: w * l });
  }
  const mat = t.match(/Material:\s*(.{3,40}?)\s*(?:Machine Wash|Wash |Iron |Size |$)/i);
  return { dimensions, material: mat ? mat[1].trim() : null };
};

// normalise
// Keep cents: rounding $12.49 to 12 would let a wrong "$12.99" pass factcheck.
const money = (v) => Math.round(parseFloat(v) * 100) / 100;
const products = raw.map((p) => {
  const variants = (p.variants || []).map((v) => ({
    title: v.title,
    price: money(v.price),
    compareAt: v.compare_at_price ? money(v.compare_at_price) : null,
    sku: v.sku || null,
    available: v.available !== false,
  }));
  const prices = variants.map((v) => v.price).filter(Number.isFinite);
  return {
    specs: readSpecs(p.body_html),
    handle: p.handle,
    title: p.title,
    url: `${base}/products/${p.handle}`,
    type: p.product_type || null,
    tags: p.tags || [],
    variants,
    variantCount: variants.length,
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
    images: (p.images || []).length,
  };
});

// facts block: the only thing factcheck.mjs reads
const uniq = (a) => [...new Set(a)].filter((x) => x !== null && x !== undefined && x !== "");
const allVariants = products.flatMap((p) => p.variants);
const allPrices = allVariants.map((v) => v.price).filter(Number.isFinite);

const facts = {
  prices: uniq(allPrices).sort((a, b) => a - b),
  compareAtPrices: uniq(allVariants.map((v) => v.compareAt)).sort((a, b) => a - b),
  productTitles: uniq(products.map((p) => p.title)),
  productHandles: uniq(products.map((p) => p.handle)),
  productUrls: uniq(products.map((p) => p.url)),
  variantTitles: uniq(allVariants.map((v) => v.title)),
  outOfStockVariants: allVariants.filter((v) => !v.available).map((v) => v.title),
  skus: uniq(allVariants.map((v) => v.sku)),
  priceMin: allPrices.length ? Math.min(...allPrices) : null,
  priceMax: allPrices.length ? Math.max(...allPrices) : null,
  dimensions: uniq(
    products.flatMap((p) => p.specs.dimensions.map((d) => `${d.label}|${d.w}x${d.l}|${d.sqin}`))
  ).map((s) => {
    const [label, wl, sqin] = s.split("|");
    const [w, l] = wl.split("x").map(Number);
    return { label, w, l, sqin: +sqin };
  }),
  materials: uniq(products.map((p) => p.specs.material)),
};

const out = {
  brand: flag("brand", domain.replace(/^https?:\/\//, "").replace(/^www\./, "").split(".")[0]),
  domain: base,
  currency: CUR,
  pulledAt: new Date().toISOString(),
  source,
  productCount: products.length,
  missingHandles: missing,
  products,
  facts,
};

const outPath = flag("out", `.truth/${out.brand}.json`);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));

// report
const W = 72;
const fm = (n) => (Number.isInteger(n) ? n : n.toFixed(2));
console.log("=".repeat(W));
console.log(`TRUTH FILE  ${out.brand}   ${out.pulledAt.slice(0, 16).replace("T", " ")}`);
console.log("=".repeat(W));
for (const p of products) {
  const band = p.priceMin === p.priceMax ? `${CUR}${fm(p.priceMin)}` : `${CUR}${fm(p.priceMin)}-${fm(p.priceMax)}`;
  console.log(`  ${p.title.slice(0, 44).padEnd(46)} ${band.padStart(13)}  ${p.variantCount}v`);
}
if (missing.length) console.log(`\n  MISSING HANDLES: ${missing.join(", ")}`);
console.log("-".repeat(W));
console.log(`  ${products.length} products, ${allVariants.length} variants, ` +
            `${facts.prices.length} distinct prices, ${CUR}${fm(facts.priceMin)}-${fm(facts.priceMax)}`);
if (facts.outOfStockVariants.length)
  console.log(`  out of stock: ${facts.outOfStockVariants.length} variants (do not build ads on these)`);
console.log(`  written to ${outPath}`);
console.log("=".repeat(W));
if (missing.length) process.exit(2);
