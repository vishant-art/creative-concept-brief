---
name: creative-concept-brief
description: Write video ad concepts a crew can shoot without a call. Each concept has a watched reference ad (Ad Library ID, days live, runtime), a core idea with a number, 3 hooks in quotes, a timecoded shot table, an editing brief and a "what we could not verify" flag. Scripts must flow when spoken. Every price and product is checked against a truth file pulled from the live store. Use for "write ad concepts", "creative brief", "UGC script", "concept sheet", "video ad script".
---

# Creative concept brief

A concept is something a creator, a cameraperson and an editor can make from the page alone. If someone has to call you to ask what happens in second 4, it is not a concept yet.

The rule under everything else: write words that can go inside quotation marks, not descriptions of words. "The creator explains that the serum fades spots" is a note to a writer who never showed up. "I used this for 6 weeks and the spot on my cheek is gone" is a line someone can say.

## When to use

- Writing ad concepts, UGC briefs, talking-head scripts or a concept sheet for a D2C brand.
- Turning a competitor reference into your own version.
- Reviewing someone else's concept sheet before it goes to a client or a creator.

Do not use it for static ads or for strategy decks with no shoot attached.

## Inputs you need

1. The brand's store domain (most Shopify stores expose a public catalogue; if the store blocks it or is not Shopify, save a product list as JSON and use `--input`).
2. The product or products the ad is about, and whether they are in stock.
3. At least one reference ad per concept that you have actually watched (see step 2).
4. The speaker, if known: language (English, Hindi, Hinglish, etc.) and speaking pace.
5. Any real numbers the brand can stand behind: price, pack size, reviews count, repeat rate, delivery time.

## Method

### 1. Build the truth file first

```bash
node scripts/truthfile.mjs brand-store.com --collection all --brand demo --out .truth/demo.json
# or only the hero products
node scripts/truthfile.mjs brand-store.com --handles vitamin-c-serum,night-cream
# offline, from a saved products.json
node scripts/truthfile.mjs --input products.json --domain brand-store.com --brand demo
```

It writes every product title, variant, price, compare-at price, stock flag, size chart and material it can read, and prints out-of-stock variants.

Why: guessing which products a brand sells takes rounds of correction with the client. One sheet needed four rounds before it named the five products the brand actually sells. Pull it, do not remember it. Never build an ad on an out-of-stock product.

Also open the live site yourself on the day: current offer, discount code, free gift, shipping line. Offers change weekly and are not in the catalogue.

### 2. Pick and watch the reference

For each concept, find a real ad in the Meta Ad Library (or TikTok Creative Center) that has run a long time. Record:

- Advertiser name and Ad Library ID
- Days live (start date to today) and whether it is still active
- Runtime in seconds
- What happens second by second, written from watching it

Download the video and watch it frame by frame (try yt-dlp on the Ad Library video URL; if it fails, save the video file from the page). Do not judge an ad from its thumbnail or from the first frame.

Why: a reference you did not watch leads to a concept built on a guess. Days live is the best free signal that an ad works, since brands do not keep paying for losers. Every claim about a competitor ad must carry its Ad Library ID so anyone can check it.

### 3. Write the spoken script as paragraphs first

Before any table, write what the person on camera says, as plain paragraphs, the way they would say it to one customer.

- Talk to "you" (or "aap") from the first line.
- Link sentences with "so", "then", "because", "that's why" (in Hinglish: "toh", "kyunki", "isliye").
- No fragment lines ("Same skin. Same routine. New result."). No "Step 1, Step 2" list-reading.
- Open on the viewer's situation, then the proof, then the product, then the ask.
- Use real numbers: price, days, pack size, reviews.

Read it aloud. If you stumble, the creator will too.

Then size it to the runtime. Example pace: about 3 words a second in English for a calm speaker (180 a minute), a little faster in Hinglish; measure your own speaker from one of their existing videos (word count divided by seconds of speech). A 30 second ad at 3 words a second holds about 90 words, minus pauses and the end card.

Why: scripts written as beats in a table read like a list of slogans when spoken. Clients reject them as "standalone words, not a person talking". Paragraphs first, table second, fixes it.

### 4. Fill the six parts of the concept

Every concept has all six. Missing any one means it goes back.

1. **Reference**: advertiser, Ad Library ID, days live, runtime, one line on what you took from it.
2. **Core idea** in two sentences, with at least one number in it.
3. **Three hooks**, each in quotation marks, each a line someone says or a line of on-screen text. Different angles (problem, result, objection), not three rewordings.
4. **Shot table** with these exact columns:

   | Time | Beat | Visual | On-screen text | Audio |
   |---|---|---|---|---|

   Every row has a timecode. Visual names the framing and the object ("close-up, hand holding the 30 ml bottle 20 cm from lens"), never a mood ("aesthetic product shot"). On-screen text and Audio are quoted words or a named sound.
5. **Editing brief**: cut rhythm (for example "a cut every 1.5 to 2 s in the first 6 s"), caption style and position, music bed and level, aspect ratios (9:16 first, 4:5 and 1:1 crops), end card.
6. **What we could not verify**: every claim you could not confirm, and what would settle it ("50 ml pack size: not on the product page, ask the brand").

If you cannot fill the shot table, you do not have a concept yet. You have a theme. Go back to step 2.

### 5. Run the gates

```bash
node scripts/factcheck.mjs .truth/demo.json concepts.md --rivals acme,othbrand
```

- FAIL: a price, product name or link that contradicts the store. Fix it.
- REVIEW: claims a machine cannot settle ("matching", "comes with", "free gift", "20% off"). Check each on the live site; confirm or cut.
- UNVERIFIED: specs the store data does not carry (pack size, "dermatologist tested", GSM). Move them into the "What we could not verify" section or get proof.

`--rivals` lists competitor brands you quote on purpose, so "Acme serum" in a reference description is not read as a claim about your brand. `--kinds` adds product nouns to watch for beyond the ones in the product titles. factcheck only catches a made-up product when its type word (serum, lotion, kurta) is in the catalogue or in `--kinds`, so add the types you write about, and still read every product name yourself.

Then run a language check for AI tells (see the list below). Any plain-language linter works; the list is what matters.

Why: a sheet once passed a language check with zero flags while promising a "matching" item the brand does not sell. Language checks read words; this reads facts. You need both.

### 6. Look at everything yourself

Open every reference link, every screenshot and every frame you cite. Scripts that save 70 screenshots do not count as looking at them. Read every line of the final sheet, including table headers and the footer.

## The tells that make a concept read as machine-written

| Tell | Example | Fix |
|---|---|---|
| Seesaw | "It's not a serum, it's a ritual." | Say the second half only, or cut it. |
| Chant | "Glow more. Worry less. Live more." | Keep one line, or none. |
| Unshootable | aesthetic, calming, aspirational, seamless, elevated | Name the framing, distance or object. |
| Reported | "The creator explains that...", "goes into a rant about..." | Write the line, in quotes. |
| Hedge | may help, can support, is designed to | Verify and state it, or cut it. |
| Filler | journey, ritual, moment, experience, curated, authentic | Delete; check nothing was lost. |
| Wisdom opener | "Sometimes...", "In a world where..." | Start on the concrete noun. |
| Small-big | "Small habits, big difference", "game-changer" | Replace with the actual number. |
| Verbatim repeat | the same closing line in two concepts | Write each ending for its own concept. |

Two positive signals: quoted lines and hard numbers. Example from a calibration run: a rejected deck had 9 quoted lines and 0 numbers in about 1,000 words; a strong human-written sheet had 61 quoted lines and 115 numbers. A human-written sheet is not automatically clean either: a strategist's own sheet still had 9 "reported" lines to fix.

## Common traps

- **Citing a reference you did not open.** If you only saw the thumbnail, say so in the gap flag or find another reference.
- **Prices from memory or from an old screenshot.** Prices and offers change; the truth file is from today.
- **Product names that sound right.** "Glow Body Lotion" may not exist. factcheck flags capitalised product-shaped phrases that are not in the catalogue.
- **Bundles and offers.** A bundle price is fine if it is the sum of two live prices or a live bundle product; anything else is invented.
- **Out-of-stock heroes.** Check the stock flag before you write a concept around a product.
- **Festival concepts after the festival.** Date-bound hooks expire; mark the end date in the brief.
- **Hedged prose hiding gaps.** "May help with dullness" is a gap pretending to be copy. Put it in the gap flag instead.
- **Over-long scripts.** 160 words do not fit in 30 seconds at a natural pace. Count them.

## Worked example (one concept, shortened)

**Concept 2: "Six weeks, one bottle"**

- **Reference**: Acme Skin, Ad Library ID 1234567890 (example), live 96 days and still active, 27 s. Selfie video, the creator holds a phone photo of her old skin next to her face at 0:03. We take the photo-beside-face reveal.
- **Core idea**: A buyer shows her week-1 photo next to her face today, 6 weeks later, and says what she paid. One ₹799 bottle lasted the 6 weeks.
- **Hooks**:
  - "This is my cheek six weeks ago. This is today."
  - "I spent ₹799 on one bottle and I'm still on it."
  - "I didn't believe the reviews either, so I took a photo on day one."
- **Spoken script (draft as paragraph)**: "This is my cheek six weeks ago, and this is today. I'm not wearing any makeup, so you can see it. I started this Vitamin C Serum because the spot from a pimple last year just wasn't going, and I took a photo on day one because honestly I didn't believe the reviews. It's ₹799, I've used it every night, and I'm still on the same bottle. If you've got a mark that won't fade, try it for six weeks and take your own photo."  (about 85 words: at 3 words a second that is about 28 s, longer than the 21 s of speech in the shot table, so cut about 20 words before the shoot, for example the makeup line and "because honestly I didn't believe the reviews")
- **Shot table**:

| Time | Beat | Visual | On-screen text | Audio |
|---|---|---|---|---|
| 0:00-0:03 | Hook | Selfie, phone photo held beside left cheek, both in frame | "Day 1 vs day 42" | "This is my cheek six weeks ago, and this is today." |
| 0:03-0:08 | Proof | Push in to cheek, no makeup, window light | "No makeup" | "I'm not wearing any makeup, so you can see it." |
| 0:08-0:15 | Why | Bottle in hand 20 cm from lens, label readable | "Vitamin C Serum, 30 ml" | "I started this Vitamin C Serum because..." |
| 0:15-0:21 | Price and ask | Bottle on bedside table, creator applies 2 drops | "₹799" | "It's ₹799... try it for six weeks." |
| 0:21-0:24 | End card | Static product card | "Shop now" | Music up, then fade |

- **Editing brief**: cut every 1.5 to 2.5 s; small captions at chest height, left-aligned; music bed about 10 dB under the voice; 9:16 master, 4:5 crop; end card 3 s.
- **What we could not verify**: the 6-week result is the creator's experience, not a tested claim; confirm she used it for 6 weeks before filming. "30 ml lasts 6 weeks" is not on the product page; ask the brand for usage per night.

## What good output looks like

- Each concept fits on one screen and can be handed to a creator as is.
- Every concept has all six parts; every shot-table row has a timecode.
- Every spoken line is in quotes and reads naturally aloud; word count fits the runtime.
- Every price, product name and link passes factcheck; REVIEW items are settled; UNVERIFIED items sit in the gap flag.
- Every reference has an Ad Library ID, days live and runtime, and was watched.
- No line from the tells table appears; no closing line repeats across concepts.

## Scripts

- `scripts/truthfile.mjs`: pulls the live catalogue into `.truth/<brand>.json`. Run with `--help` for options. Uses public storefront endpoints; no token needed.
- `scripts/factcheck.mjs`: checks a concept file (.md, .html, .txt) against the truth file. Exit code 1 on any FAIL, so it can sit in a pre-send check.

Both need Node 18 or newer and have no dependencies.
