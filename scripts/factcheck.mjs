#!/usr/bin/env node
/* factcheck: verifies every checkable claim in a deliverable against a truth file made by truthfile.mjs.

   Usage:
     node factcheck.mjs <truthfile.json> <deliverable.html|md|txt> [--rivals a,b] [--kinds serum,cream] [--sizes small,large] [--currency ₹]

   Why this exists: a concept sheet can score perfectly on a language check while claiming a
   "matching" product that the brand does not sell. A language check reads words, not truth.
   This is the truth check.

   Three verdicts, on purpose:
     FAIL        contradicts the truth file. Do not ship.
     REVIEW      an existence claim a machine cannot settle. A human confirms or cuts it.
     UNVERIFIED  a spec the truth file does not carry. Goes in the "What we could not verify" section.

   REVIEW is not a soft FAIL. It is where invented products hide, and the point is that
   someone looks at it rather than letting it pass silently. */

import fs from "fs";

const argv = process.argv.slice(2);
const HELP = `factcheck: check a deliverable's prices, product names, links and specs against a truth file

  node factcheck.mjs <truthfile.json> <deliverable> [options]

Options
  --rivals    competitor brand names the document may name (comma-separated). A concept sheet
              quotes rival ads on purpose; without this, "<Rival> serum" reads as a claim that
              the brand sells one. Declared by the operator, never inferred.
  --kinds     extra product nouns to watch for (comma-separated). By default the last word of
              every product title in the truth file is used (e.g. "serum", "bedsheet").
  --sizes     size words to check against variant names (default: small,medium,large,single,double,king,queen,twin,mini,travel)
  --currency  currency symbol (default: the truth file's currency, else ₹)

Exit codes: 0 clean or review, 1 any FAIL or usage error.`;

if (!argv.length || argv.includes("--help") || argv.includes("-h")) {
  console.log(HELP);
  process.exit(argv.length ? 0 : 1);
}
const take = (name) => {
  const i = argv.indexOf("--" + name);
  if (i === -1 || !argv[i + 1]) return null;
  return argv.splice(i, 2)[1];
};
const list = (s) => (s ? s.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean) : []);
const RIVALS = list(take("rivals"));
const EXTRA_KINDS = list(take("kinds"));
const SIZES = list(take("sizes") || "small,medium,large,single,double,king,queen,twin,mini,travel");
const curArg = take("currency");
const [truthPath, docPath] = argv;
if (!truthPath || !docPath) {
  console.error(HELP);
  process.exit(1);
}
const T = JSON.parse(fs.readFileSync(truthPath, "utf8"));
const rawDoc = fs.readFileSync(docPath, "utf8");
const CUR = curArg || T.currency || "₹";
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// text + hrefs
// Block edges become newlines, not spaces, so a claim cannot run across table cells.
const BLOCK = /<\/?(?:td|th|tr|table|div|p|li|ul|ol|dd|dt|dl|br|h[1-6]|section|footer|header|blockquote)\b[^>]*>/gi;
const hrefs = [
  ...[...rawDoc.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
  ...[...rawDoc.matchAll(/\]\((https?:[^)\s]+)\)/g)].map((m) => m[1]), // markdown links
];
const text = rawDoc
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(BLOCK, "\n")
  .replace(/<[^>]+>/g, " ")
  .replace(/&#8209;|&#x2011;/g, "-")
  .replace(/&nbsp;|&#160;/g, " ")
  .replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "'")
  .replace(/&#8243;/g, '"').replace(/&#215;|&times;/g, "x")
  .replace(/&[a-z]+;|&#\d+;/gi, " ")
  .replace(/[^\S\n]+/g, " ")
  .replace(/\s*\n\s*/g, "\n");

const F = T.facts;
const out = { fail: [], review: [], unverified: [], pass: [] };
const ctx = (i, n = 58) => text.slice(Math.max(0, i - n), i + n).replace(/\n/g, " / ").trim();

// 1. money: every price must be a live variant price, a compare-at price, or a sum of two variants
const priceSet = new Set(F.prices);
const compareSet = new Set(F.compareAtPrices || []);
const curRe = CUR === "₹" ? "(?:₹|Rs\\.?|INR)" : esc(CUR);
const seenMoney = new Map();
for (const m of text.matchAll(new RegExp(`${curRe}\\s?(\\d[\\d,]*(?:\\.\\d{1,2})?)`, "g"))) {
  const n = Math.round(parseFloat(m[1].replace(/,/g, "")) * 100) / 100;
  if (!Number.isFinite(n)) continue;
  if (!seenMoney.has(n)) seenMoney.set(n, { count: 0, at: m.index });
  seenMoney.get(n).count++;
}
for (const [n, info] of [...seenMoney].sort((a, b) => a[0] - b[0])) {
  if (priceSet.has(n)) { out.pass.push(`${CUR}${n}: live variant price (x${info.count})`); continue; }
  if (compareSet.has(n)) { out.pass.push(`${CUR}${n}: live compare-at (struck) price (x${info.count})`); continue; }
  const sums = [];
  for (const a of F.prices) for (const b of F.prices) if (Math.round((a + b) * 100) === Math.round(n * 100)) sums.push(`${a}+${b}`);
  if (sums.length) { out.pass.push(`${CUR}${n}: sum of two variants (${sums[0]}) (x${info.count})`); continue; }
  out.fail.push({ what: `${CUR}${n} is not a live price`, n: info.count, ctx: ctx(info.at) });
}

// 2. product links on the brand's own domain
const host = T.domain.replace(/^https?:\/\//, "").replace(/^www\./, "");
const known = new Set(F.productUrls.map((u) => u.replace(/^https?:\/\/(www\.)?/, "")));
const linkSeen = new Map();
for (const h of hrefs) {
  if (!h.includes(host) || !h.includes("/products/")) continue;
  const u = h.split("?")[0].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  linkSeen.set(u, (linkSeen.get(u) || 0) + 1);
}
for (const [u, c] of linkSeen) {
  if (known.has(u)) out.pass.push(`link ${u.split("/products/")[1] || u} (x${c})`);
  else out.fail.push({ what: `link not in truth file: ${u}`, n: c, ctx: "" });
}

// 3. product names: real titles should be findable; anything shaped like a product of ours that is not real fails
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
// copy writes "bedsheet", the catalogue "Bed Sheet"; copy writes "serums", the catalogue "Serum".
const canon = (s) =>
  norm(s)
    .replace(/\b(bed|night|pillow|face|body|hair|lip) (sheet|suit|cover|wash|oil|balm)s?\b/g, "$1$2")
    .replace(/\b([a-z]{4,})s\b/g, "$1");
const nText = canon(text);
for (const t of F.productTitles) {
  const key = canon(t);
  if (nText.includes(key)) out.pass.push(`product named: ${t}`);
  else out.unverified.push(`product never mentioned: ${t}`);
}
const titleKinds = F.productTitles.map((t) => canon(t).split(" ").pop()).filter((w) => w && w.length > 2);
const kinds = [...new Set([...titleKinds, ...EXTRA_KINDS.map(canon)])];
const brandSlug = (T.brand || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const GENERIC = /^(the|a|an|our|new|this|that|your|its|his|her|their|one|same|old|matching|first|second|all|every|both|other|premium|normal|plain|full|hero|open|close|hold|cut|time|beat|visual|audio|theme|question|my|any|each|best|real|free|no)\b/;
const isReal = (p) => F.productTitles.some((t) => canon(t).includes(p) || p.includes(canon(t)));
const claimed = new Map();
const rivalNamed = new Set();
if (kinds.length) {
  // Case-insensitive on the noun only; the words before it must be capitalised (a proper name).
  const kindRe = kinds.map((k) => k.split(" ").map((w) => `[${w[0]}${w[0].toUpperCase()}]${esc(w.slice(1))}`).join("[^\\S\\n]")).join("|");
  const nameRe = new RegExp(`((?:[A-Z][A-Za-z']+[^\\S\\n]){1,4})(${kindRe})s?\\b`, "g");
  for (const m of text.matchAll(nameRe)) {
    const kind = canon(m[2]);
    let words = canon(m[1]).split(" ").filter(Boolean);
    if (isReal([...words, kind].join(" "))) continue;
    // A capital after a full stop or a cell edge is grammar, not a proper noun.
    if (/(^|[\n.!?:;"'—–(])\s*$/.test(text.slice(0, m.index))) words.shift();
    if (!words.length) continue;
    const phrase = [...words, kind].join(" ");
    if (isReal(phrase) || GENERIC.test(phrase)) continue;
    // "<Brand> serum" is the brand plus a common noun, not a product name.
    if (words.every((w) => brandSlug.includes(w))) continue;
    if (RIVALS.includes(words[0])) { rivalNamed.add(phrase); continue; }
    if (!claimed.has(phrase)) claimed.set(phrase, { n: 0, at: m.index });
    claimed.get(phrase).n++;
  }
}
for (const [p, i] of claimed)
  out.fail.push({ what: `named product not in truth file: "${p}"`, n: i.n, ctx: ctx(i.at) });

// 4. size words against variant names
const vWords = new Set(F.variantTitles.flatMap((v) => norm(v).split(" ")).filter((w) => w.length > 2));
if (SIZES.length)
  for (const m of text.matchAll(new RegExp(`\\b(${SIZES.map(esc).join("|")})\\b`, "gi"))) {
    const w = m[1].toLowerCase();
    if (vWords.has(w)) continue;
    out.review.push({ what: `size "${w}" is not a variant on any product`, ctx: ctx(m.index) });
  }

// 5. existence claims a machine cannot settle
const CLAIM = [
  [/\bmatching\s+([a-z ]{3,22}?)\b/gi, "claims a matching item exists"],
  [/\b(?:comes|come)\s+with\s+([a-z ]{3,22}?)\b/gi, "claims something is included"],
  [/\balso\s+available\s+(?:in|as)\s+([a-z ]{3,22}?)\b/gi, "claims another variant exists"],
  [/\b(?:same|identical)\s+(?:print|design|formula|scent)\s+(?:on|as|in)\s+([a-z ]{3,22}?)\b/gi, "claims parity across products"],
  [/\bfree\s+(?:gift|shipping|delivery|sample)\b/gi, "claims an offer: check the live site today"],
  [/\b\d{1,2}\s?%\s?off\b/gi, "claims a discount: check the live site today"],
];
for (const [re, why] of CLAIM)
  for (const m of text.matchAll(re))
    out.review.push({ what: `${why}: "${m[0].trim()}"`, ctx: ctx(m.index) });

// 6. size chart and fibre, which the truth file does carry when the product page prints them
const DIM = F.dimensions || [];
const MAT = F.materials || [];
const dimSeen = new Map();
for (const m of text.matchAll(/\b(\d{2,3})\s?["″]\s?[x×]\s?(\d{2,3})\s?["″]/gi)) {
  const [a, b] = [+m[1], +m[2]];
  const hit = DIM.find((d) => (d.w === a && d.l === b) || (d.w === b && d.l === a));
  const k = `${a}x${b}`;
  if (!dimSeen.has(k)) dimSeen.set(k, { n: 0, at: m.index, hit });
  dimSeen.get(k).n++;
}
for (const [k, i] of dimSeen) {
  if (i.hit) out.pass.push(`${k}": ${i.hit.label} on the size chart (x${i.n})`);
  else if (DIM.length) out.fail.push({ what: `${k}" is not on the published size chart`, n: i.n, ctx: ctx(i.at) });
  else out.unverified.push(`dimensions ${k}" (x${i.n}): no size chart pulled`);
}
for (const m of text.matchAll(/\b(\d{2,3}[^\S\n]?%[^\S\n]?[a-z]{4,12}(?:[^\S\n]+[a-z]{4,12})?)\b/gi)) {
  const hit = MAT.some((x) => norm(x) === norm(m[1]));
  if (hit) out.pass.push(`material "${m[1]}": matches the product page`);
  else if (MAT.length) out.review.push({ what: `material claim "${m[1]}" not on the product page`, ctx: ctx(m.index) });
}

// 7. specs the truth file cannot carry
const SPEC = [
  [/\b\d{2,4}\s?GSM\b/gi, "fabric weight"],
  [/\b\d{3,4}\s?TC\b|\bthread count\b/gi, "thread count"],
  [/\b(?:OEKO-?TEX|GOTS|lab[- ]tested|clinically (?:tested|proven)|dermatologist[- ]tested|certified)\b/gi, "certification or test claim"],
  [/\b\d{1,3}\s?(?:ml|g|gm|kg)\b/gi, "pack size"],
];
const spec = new Map();
for (const [re, label] of SPEC)
  for (const m of text.matchAll(re)) {
    const k = `${label}: ${m[0].trim()}`;
    spec.set(k, (spec.get(k) || 0) + 1);
  }
const vNames = new Set(F.variantTitles.map((v) => norm(v).replace(/ /g, "")));
for (const [k, n] of spec) {
  const val = norm(k.split(": ")[1]).replace(/ /g, "");
  if (k.startsWith("pack size") && vNames.has(val)) { out.pass.push(`${k}: a variant name (x${n})`); continue; }
  out.unverified.push(`${k} (x${n}): not in store data, confirm with the brand`);
}

// report
const W = 76;
const line = (c) => console.log(c.repeat(W));
line("=");
console.log(`FACTCHECK   ${docPath.split("/").pop()}`);
console.log(`truth       ${truthPath}  (pulled ${T.pulledAt.slice(0, 16).replace("T", " ")})`);
console.log(`catalogue   ${T.productCount} products, ${F.prices.length} distinct prices, ${CUR}${F.priceMin}-${F.priceMax}`);
line("=");
const block = (title, items, fmt) => {
  if (!items.length) return;
  console.log(`\n${title}  (${items.length})`);
  line("-");
  items.forEach(fmt);
};
block("FAIL: contradicts the catalogue", out.fail, (i) => {
  console.log(`  x ${i.what}${i.n > 1 ? `  x${i.n}` : ""}`);
  if (i.ctx) console.log(`      ...${i.ctx}...`);
});
block("REVIEW: claims a human must settle", out.review, (i) => {
  console.log(`  ? ${i.what}`);
  if (i.ctx) console.log(`      ...${i.ctx}...`);
});
block("UNVERIFIED: not in store data, for the 'What we could not verify' section", out.unverified, (i) =>
  console.log(`  . ${i}`)
);
// Say what the allowlist swallowed. A silent skip is how a real miss hides.
if (rivalNamed.size)
  console.log(`\nALLOWED as competitor product names (--rivals ${RIVALS.join(",")})\n` +
              "-".repeat(W) + "\n  " + [...rivalNamed].map((p) => `"${p}"`).join(", "));
console.log("");
line("=");
const v = out.fail.length ? "FAIL" : out.review.length ? "REVIEW" : "CLEAN";
console.log(`  ${out.pass.length} verified, ${out.fail.length} failed, ` +
            `${out.review.length} to review, ${out.unverified.length} unverified`);
console.log(`  VERDICT  ${v}` + (v === "FAIL" ? "  -> do not ship" : v === "REVIEW" ? "  -> settle the questions above, then ship" : "  -> ship"));
line("=");
process.exit(out.fail.length ? 1 : 0);
