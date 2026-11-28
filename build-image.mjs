/**
 * THE FRIDAY WIRE — 27 November 2026, square edition.
 *
 * Build-time script for the make.fun bounty
 * "Sum up 27 November's world news in one image"
 * (https://make.fun/bounty/news-image-20261127).
 *
 * Builds one SVG (1024 x 1024) from the 16 verified stories below
 * (see STORIES.md for sources) and renders it to entry.png with sharp.
 * Deterministic: no randomness, no current time, no network.
 * The graded program is main.ts, which only copies entry.png.
 *
 * Usage (build-time only, sharp required):
 *   NODE_PATH=../news-image-20261125/node_modules node build-image.mjs
 * Output: entry.png (1024 x 1024, PNG, <= 1 MiB)
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const W = 1024;
const H = 1024;
const MARGIN = 32;
const PAPER = "#FBF6E9";
const INK = "#1B1B1B";
const MUTED = "#5B564A";
const RULE = "#1B1B1B";
const CARD_BG = "#FFFFFF";
const CARD_BORDER = "#D9D0BE";
const RED = "#B91C1C";

const TAG_COLORS = {
  "U.S.": "#1D4ED8",
  WORLD: "#0F766E",
  MARKETS: "#166534",
  CULTURE: "#7C3AED",
};

const SANS = "DejaVu Sans, sans-serif";
const SERIF = "DejaVu Serif, serif";

const LEAD = {
  category: "WORLD",
  tag: "IRAN BLOCKADE",
  headline: "US Disables Second Ship in Iran Blockade",
  summary:
    "The US military disables a second merchant ship trying to breach its blockade of Iranian ports, as the standoff over Iran deepens and Tehran denies any role in the Kuwait drone attack.",
};

const CARDS = [
  {
    category: "WORLD",
    headline: "Kuwait Drone Strike Kills Two Italians",
    summary:
      "Two Italian technicians die from shrapnel of intercepted Iranian drones at a Kuwaiti site; Italy blames Tehran, which denies it.",
  },
  {
    category: "U.S.",
    headline: "Thanksgiving Storms Cut Power to Thousands",
    summary:
      "Storms cut power to hundreds of thousands in the eastern US, and the 100th Macy's parade moves to Saturday — a first in its history.",
  },
  {
    category: "WORLD",
    headline: "EU Summit Stalls on Ukraine Loan",
    summary:
      "Ukraine loan talks stall at the EU summit; 24 states back a December revisit, and no 2028–2034 budget deal is reached.",
  },
  {
    category: "WORLD",
    headline: "Uganda Tests Ebola Vaccine as Cases Grow",
    summary:
      "Uganda tests a Moderna Ebola vaccine as the DR Congo outbreak passes 12,000 cases, with nearly 5,900 deaths reported.",
  },
  {
    category: "WORLD",
    headline: "Israeli Strikes Kill Nine in Gaza",
    summary:
      "Israeli strikes kill nine in Gaza, including a Hamas-appointed deputy education minister, as Hamas weighs its response.",
  },
  {
    category: "MARKETS",
    headline: "US Tariff Plan Draws Global Pushback",
    summary:
      "US trading partners reject Washington's new tariff justification, with Japan among those pushing back as the tariff row widens.",
  },
  {
    category: "WORLD",
    headline: "New Zealand Coalition One Seat Short",
    summary:
      "New Zealand's ruling coalition falls one seat short of a majority in the official count: Labour 29.88%, National 40 seats.",
  },
  {
    category: "WORLD",
    headline: "Spain Heads to Snap Vote on Sunday",
    summary:
      "Spain votes Sunday in a snap election, with conservatives leading the polls as Prime Minister Sánchez makes his final pitch.",
  },
  {
    category: "WORLD",
    headline: "Houthis Launch Attacks Toward Riyadh",
    summary:
      "The Houthis launch attacks toward Riyadh, and Saudi-led strikes hit Sanaa, as the Yemen conflict spills further across the region.",
  },
];

const ALSO = [
  { category: "WORLD", headline: "North Korea suspends military aid to Russia" },
  { category: "MARKETS", headline: "Germany approves record defence rise" },
  { category: "WORLD", headline: "UK net migration lowest since 1997" },
  { category: "MARKETS", headline: "France slips into technical recession" },
  { category: "MARKETS", headline: "Global stocks rally: S&P +1.6%" },
  { category: "CULTURE", headline: "Man dressed as Jesus halts Portugal debate" },
];

function escapeXml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Greedy word wrap using an estimated average character width. */
function wrapText(text, widthPx, fontSize, bold) {
  const charW = fontSize * (bold ? 0.6 : 0.55);
  const maxChars = Math.max(8, Math.floor(widthPx / charW));
  const words = text.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Wrap to at most maxLines lines, truncating the last line with an ellipsis. */
function fitLines(text, widthPx, fontSize, bold, maxLines) {
  const lines = wrapText(text, widthPx, fontSize, bold);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const charW = fontSize * (bold ? 0.6 : 0.55);
  const maxChars = Math.max(8, Math.floor(widthPx / charW));
  let last = kept[maxLines - 1];
  while (last.length > maxChars - 1)
    last = last.slice(0, last.lastIndexOf(" ") > 0 ? last.lastIndexOf(" ") : maxChars - 1);
  kept[maxLines - 1] = last + "…";
  return kept;
}

function textLines(lines, x, y, fontSize, lineHeight, fill, bold, fontFamily) {
  return lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${y + i * lineHeight}" font-family="${fontFamily}" font-size="${fontSize}" ${
          bold ? 'font-weight="bold"' : ""
        } fill="${fill}">${escapeXml(line)}</text>`,
    )
    .join("\n");
}

function buildSvg() {
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
  );
  parts.push(`<rect width="${W}" height="${H}" fill="${PAPER}"/>`);

  // ---- Masthead ----
  parts.push(`<rect x="${MARGIN}" y="18" width="${W - 2 * MARGIN}" height="4" fill="${RULE}"/>`);
  parts.push(
    `<text x="${W / 2}" y="66" font-family="${SERIF}" font-size="54" font-weight="bold" text-anchor="middle" fill="${INK}">THE FRIDAY WIRE</text>`,
  );
  parts.push(
    `<text x="${MARGIN}" y="92" font-family="${SANS}" font-size="15" font-weight="bold" fill="${INK}">FRIDAY, 27 NOVEMBER 2026</text>`,
  );
  parts.push(
    `<text x="${W / 2}" y="92" font-family="${SANS}" font-size="15" font-weight="bold" text-anchor="middle" fill="${RED}">16 STORIES &#8226; ONE PAGE</text>`,
  );
  parts.push(
    `<text x="${W - MARGIN}" y="92" font-family="${SANS}" font-size="15" font-weight="bold" text-anchor="end" fill="${INK}">THE WORLD IN BRIEF</text>`,
  );
  parts.push(`<rect x="${MARGIN}" y="102" width="${W - 2 * MARGIN}" height="2" fill="${RULE}"/>`);

  // ---- Lead story ----
  const leadX = MARGIN;
  const leadY = 114;
  const leadW = W - 2 * MARGIN;
  const leadH = 158;
  parts.push(`<rect x="${leadX}" y="${leadY}" width="${leadW}" height="${leadH}" fill="${CARD_BG}" stroke="${CARD_BORDER}" stroke-width="1"/>`);
  parts.push(`<rect x="${leadX}" y="${leadY}" width="10" height="${leadH}" fill="${RED}"/>`);
  parts.push(
    `<text x="${leadX + 28}" y="${leadY + 24}" font-family="${SANS}" font-size="13" font-weight="bold" fill="${RED}">${LEAD.tag} &#8226; ${LEAD.category}</text>`,
  );
  const leadHead = fitLines(LEAD.headline, leadW - 56, 30, true, 1);
  parts.push(textLines(leadHead, leadX + 28, leadY + 62, 30, 36, INK, true, SERIF));
  const leadSum = fitLines(LEAD.summary, leadW - 56, 14, false, 2);
  parts.push(textLines(leadSum, leadX + 28, leadY + 96, 14, 18, INK, false, SANS));

  // ---- Grid: 9 cards, 3 columns x 3 rows ----
  const cols = 3;
  const gap = 10;
  const gridX = MARGIN;
  const gridY = 286;
  const gridW = W - 2 * MARGIN;
  const colW = (gridW - (cols - 1) * gap) / cols;
  const cardH = 158;
  const rowH = cardH + gap;

  CARDS.forEach((story, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gridX + col * (colW + gap);
    const y = gridY + row * rowH;
    const innerX = x + 12;
    const innerW = colW - 24;
    parts.push(
      `<rect x="${x}" y="${y}" width="${colW}" height="${cardH}" fill="${CARD_BG}" stroke="${CARD_BORDER}" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${innerX}" y="${y + 18}" font-family="${SANS}" font-size="10.5" font-weight="bold" fill="${TAG_COLORS[story.category]}">${story.category}</text>`,
    );
    const head = fitLines(story.headline, innerW, 15, true, 2);
    parts.push(textLines(head, innerX, y + 42, 15, 18, INK, true, SANS));
    const sumY = y + 42 + (head.length - 1) * 18 + 20;
    const sum = fitLines(story.summary, innerW, 11.5, false, 3);
    parts.push(textLines(sum, innerX, sumY, 11.5, 14, MUTED, false, SANS));
  });

  // ---- Also in the news: 6 headlines, 2 columns x 3 rows ----
  const alsoY = 812;
  parts.push(
    `<text x="${MARGIN}" y="${alsoY}" font-family="${SANS}" font-size="15" font-weight="bold" fill="${RED}">ALSO IN THE NEWS</text>`,
  );
  parts.push(`<rect x="${MARGIN}" y="${alsoY + 8}" width="${W - 2 * MARGIN}" height="1.5" fill="${RULE}"/>`);
  const alsoColW = (W - 2 * MARGIN - 24) / 2;
  ALSO.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = MARGIN + col * (alsoColW + 24);
    const y = alsoY + 36 + row * 34;
    const head = fitLines(item.headline, alsoColW - 90, 13.5, true, 1)[0];
    // One text element with two tspans: the headline starts exactly where
    // the tag ends, so the bullet can never overlap the first letter.
    parts.push(
      `<text x="${x}" y="${y}" font-family="${SANS}" font-size="13.5" font-weight="bold"><tspan fill="${TAG_COLORS[item.category]}">${escapeXml(item.category)} &#8226; </tspan><tspan fill="${INK}">${escapeXml(head)}</tspan></text>`,
    );
  });

  // ---- Footer ----
  parts.push(`<rect x="${MARGIN}" y="950" width="${W - 2 * MARGIN}" height="1.5" fill="${RULE}"/>`);
  parts.push(
    `<text x="${W / 2}" y="984" font-family="${SANS}" font-size="12.5" text-anchor="middle" fill="${MUTED}">Compiled from verified news reports &#8226; Friday, 27 November 2026 &#8226; The Friday Wire</text>`,
  );
  parts.push("</svg>");
  return parts.join("\n");
}

async function main() {
  const svg = buildSvg();
  const outPath = path.join(__dirname, "entry.png");
  const info = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(outPath);
  const size = fs.statSync(outPath).size;
  console.log(
    `Wrote ${outPath}: ${info.width}x${info.height}, ${size} bytes (${(size / 1024).toFixed(1)} KB), ${1 + CARDS.length + ALSO.length} stories`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
