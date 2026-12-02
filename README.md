# creative-concept-brief

Write ad concepts a crew can shoot: a watched reference ad, hooks in quotes, a timed shot table and an editing brief. Includes scripts that check every price, product and link against the live store.

A Claude Code skill. It is part of [cosmisk-skills](https://github.com/vishant-art/cosmisk-skills), a set of skills for running Meta ads for D2C brands. The lessons come from Smashed, our performance marketing agency. Published by [Cosmisk](https://cosmisk.com).

## Install

```bash
git clone https://github.com/vishant-art/creative-concept-brief ~/.claude/skills/creative-concept-brief
```

Start a new Claude Code session and the skill loads. To use it in one project only, clone it into that project's `.claude/skills/` folder.

## Needs

- Node 18 or newer. No packages to install.
- The brand's store domain. Most Shopify stores serve their catalogue publicly; if a store blocks it or is not on Shopify, save the products as JSON and use `--input`.
- Access to the Meta Ad Library (free, in a browser) to find and watch reference ads. yt-dlp helps download them.

## First run

Pull the live catalogue of any public Shopify store (five products here), then check a one-line concept against it:

```bash
node ~/.claude/skills/creative-concept-brief/scripts/truthfile.mjs www.allbirds.com --collection all --limit 5 --currency '$' --out .truth/test.json
echo 'The Glow Body Lotion is $9.99 and comes with a free gift.' > concept.md
node ~/.claude/skills/creative-concept-brief/scripts/factcheck.mjs .truth/test.json concept.md --kinds lotion
```

The first command lists five products with their price ranges and how many variants are out of stock, and writes `.truth/test.json`. The second ends in "VERDICT FAIL" and exits with code 1: $9.99 is not a live price and "glow body lotion" is not in the catalogue, and it lists "comes with" and "free gift" to review by hand. Allbirds is used only as a public example store. For your own brand, use its domain, or tell Claude "write three ad concepts for <product> on <store domain>".

## Inside

- `SKILL.md`: the method and the rules, with the reason for each.
- `scripts/`: helper scripts. Run any of them with `--help` first.

## Use with care

Read the rules in SKILL.md and check what Claude produces before you use it. Example numbers are labelled as examples. Nothing here promises a result.

## Licence

MIT. See [LICENSE](LICENSE).
