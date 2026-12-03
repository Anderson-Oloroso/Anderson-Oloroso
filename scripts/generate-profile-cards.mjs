#!/usr/bin/env node
/**
 * Pure-SVG Profile Card Generator for Anderson-Oloroso GitHub README
 * Generates unified dark-mode cards with colored gradient bottom borders
 * across all profile sections (Intro, Sobre Mí, Qué Hago, Stack, Proyectos, Contacto).
 * Zero external dependencies — Node.js 20+ ESM.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const OUTPUT_DIR = resolve(process.cwd(), 'assets', 'cards');

const CARD_WIDTH = 460;
const SIDE_PADDING = 24;
const USABLE_WIDTH = CARD_WIDTH - SIDE_PADDING * 2; // 412px
const MAX_DESC_CHARS = 54;
const MAX_DESC_LINES = 4;
const PILL_GAP = 8;

const PALETTE = {
  bgStart: '#0D1117',
  bgEnd: '#121926',
  border: '#2B3440',
  topHairline: 'rgba(255,255,255,0.06)',
  divider: '#21262D',
  pillBg: '#161B22',
  pillBorder: '#2B3440',
  pillText: '#C9D1D9',
  textPrimary: '#E6EDF3',
  textSecondary: '#9BA6B2',
  textMuted: '#7D8590',
  badgeBg: '#161B22',
  prodDot: '#22C55E',
  prodText: '#56D364',
  prodBorder: 'rgba(34, 197, 94, 0.35)'
};

const FONT_SANS = "'Segoe UI', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace";

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function wrapText(text, maxChars = MAX_DESC_CHARS, maxLines = MAX_DESC_LINES) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    if (word.length > maxChars) {
      throw new Error(`Word "${word}" exceeds maxChars (${maxChars})`);
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }

  for (const line of lines) {
    if (line.length > maxChars) {
      throw new Error(`Line "${line}" exceeds maxChars (${maxChars})`);
    }
  }
  if (lines.length > maxLines) {
    throw new Error(
      `Wrapped text has ${lines.length} lines (max ${maxLines}):\n${lines.join('\n')}`
    );
  }
  return lines;
}

function layoutPills(labels, startX = SIDE_PADDING, y = 164, maxWidth = USABLE_WIDTH) {
  let cursorX = startX;
  const items = labels.map((label) => {
    const width = Math.ceil(label.length * 6.9 + 20);
    const item = { label, x: cursorX, y, width, height: 24 };
    cursorX += width + PILL_GAP;
    return item;
  });

  const totalWidth = cursorX - PILL_GAP - startX;
  if (totalWidth > maxWidth) {
    throw new Error(
      `Pill row [${labels.join(', ')}] width (${totalWidth}px) exceeds maxWidth (${maxWidth}px)`
    );
  }
  return items;
}

function layoutPillsMultiRow(
  labels,
  startX = SIDE_PADDING,
  startY = 68,
  maxWidth = USABLE_WIDTH,
  maxRows = 2
) {
  const rows = [[]];
  let cursorX = startX;

  for (const label of labels) {
    const width = Math.ceil(label.length * 6.9 + 20);
    if (width > maxWidth) {
      throw new Error(`Pill "${label}" width (${width}px) exceeds maxWidth (${maxWidth}px)`);
    }
    if (cursorX > startX && cursorX + width - startX > maxWidth) {
      rows.push([]);
      cursorX = startX;
    }
    const rowIdx = rows.length - 1;
    if (rowIdx >= maxRows) {
      throw new Error(
        `Pill layout [${labels.join(', ')}] exceeded maxRows (${maxRows})`
      );
    }
    rows[rowIdx].push({
      label,
      x: cursorX,
      y: startY + rowIdx * 30,
      width,
      height: 24
    });
    cursorX += width + PILL_GAP;
  }

  return rows.flat();
}

function renderPillsMarkup(pills) {
  return pills
    .map(
      (pill) => `
    <g>
      <rect x="${pill.x}" y="${pill.y}" width="${pill.width}" height="${pill.height}" rx="6" fill="${PALETTE.pillBg}" stroke="${PALETTE.pillBorder}" stroke-width="1" />
      <text x="${pill.x + pill.width / 2}" y="${pill.y + 15.5}" text-anchor="middle" fill="${PALETTE.pillText}" font-family="${FONT_MONO}" font-size="10.5" font-weight="500">${escapeXml(pill.label)}</text>
    </g>`
    )
    .join('');
}

function renderCardShell({ uid, width, height, accentStart, accentEnd }) {
  return `
  <defs>
    <linearGradient id="bg-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${PALETTE.bgStart}" />
      <stop offset="100%" stop-color="${PALETTE.bgEnd}" />
    </linearGradient>
    <linearGradient id="accent-${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${accentStart}" />
      <stop offset="100%" stop-color="${accentEnd}" />
    </linearGradient>
    <linearGradient id="glow-${uid}" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="${accentStart}" stop-opacity="0.12" />
      <stop offset="100%" stop-color="${accentStart}" stop-opacity="0" />
    </linearGradient>
    <clipPath id="clip-${uid}">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" />
    </clipPath>
  </defs>

  <g clip-path="url(#clip-${uid})">
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#bg-${uid})" />
    <rect x="0" y="${height - 37.5}" width="${width}" height="32" fill="url(#glow-${uid})" />
    <rect x="0" y="${height - 5.5}" width="${width}" height="5.5" fill="url(#accent-${uid})" />
    <line x1="16" y1="1.5" x2="${width - 16}" y2="1.5" stroke="${PALETTE.topHairline}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="none" stroke="${PALETTE.border}" stroke-width="1" />`;
}

/**
 * Geometric 20x20 pure-SVG icon primitives positioned at (tx, ty).
 */
function renderIcon(iconName, strokeColor, tx = 33, ty = 31, scale = 1) {
  const common = `fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  const transform = scale === 1 ? `translate(${tx}, ${ty})` : `translate(${tx}, ${ty}) scale(${scale})`;

  switch (iconName) {
    case 'terminal-brand':
      return `
        <g transform="${transform}">
          <rect x="2" y="3" width="16" height="14" rx="2.5" ${common} />
          <polyline points="5.5,7.5 8.5,10 5.5,12.5" ${common} />
          <line x1="10.5" y1="12.5" x2="14.5" y2="12.5" ${common} />
        </g>`;
    case 'compass-user':
      return `
        <g transform="${transform}">
          <circle cx="10" cy="6.5" r="3.2" ${common} />
          <path d="M4 17 C4 13.8 6.7 12 10 12 C13.3 12 16 13.8 16 17" ${common} />
        </g>`;
    case 'layers-api':
      return `
        <g transform="${transform}">
          <polygon points="10,2 18,6 10,10 2,6" ${common} />
          <polyline points="2,10 10,14 18,10" ${common} />
          <polyline points="2,14 10,18 18,14" ${common} />
        </g>`;
    case 'database-sql':
      return `
        <g transform="${transform}">
          <ellipse cx="10" cy="4.5" rx="7" ry="2.5" ${common} />
          <path d="M3 4.5 V10 C3 11.4 6.1 12.5 10 12.5 C13.9 12.5 17 11.4 17 10 V4.5" ${common} />
          <path d="M3 10 V15.5 C3 16.9 6.1 18 10 18 C13.9 18 17 16.9 17 15.5 V10" ${common} />
        </g>`;
    case 'ai-nodes':
      return `
        <g transform="${transform}">
          <line x1="10" y1="4.5" x2="4.5" y2="14.5" ${common} />
          <line x1="10" y1="4.5" x2="15.5" y2="14.5" ${common} />
          <line x1="4.5" y1="14.5" x2="15.5" y2="14.5" ${common} />
          <circle cx="10" cy="4.5" r="2.3" fill="${PALETTE.bgStart}" stroke="${strokeColor}" stroke-width="1.8" />
          <circle cx="4.5" cy="14.5" r="2.3" fill="${PALETTE.bgStart}" stroke="${strokeColor}" stroke-width="1.8" />
          <circle cx="15.5" cy="14.5" r="2.3" fill="${PALETTE.bgStart}" stroke="${strokeColor}" stroke-width="1.8" />
        </g>`;
    case 'shield-lock':
      return `
        <g transform="${transform}">
          <path d="M10 2 L17 4.8 V10 C17 14.3 13.9 17.5 10 18.6 C6.1 17.5 3 14.3 3 10 V4.8 Z" ${common} />
          <rect x="7.5" y="9.5" width="5" height="4" rx="1" ${common} />
          <path d="M8.5 9.5 V8 C8.5 7.1 9.2 6.4 10 6.4 C10.8 6.4 11.5 7.1 11.5 8 V9.5" ${common} />
        </g>`;
    case 'box-container':
      return `
        <g transform="${transform}">
          <polygon points="10,2 17.5,6.2 17.5,13.8 10,18 2.5,13.8 2.5,6.2" ${common} />
          <polyline points="2.5,6.2 10,10.2 17.5,6.2" ${common} />
          <line x1="10" y1="10.2" x2="10" y2="18" ${common} />
        </g>`;
    case 'layout-grid':
      return `
        <g transform="${transform}">
          <rect x="2.5" y="3" width="15" height="14" rx="2" ${common} />
          <line x1="2.5" y1="7.5" x2="17.5" y2="7.5" ${common} />
          <line x1="8" y1="7.5" x2="8" y2="17" ${common} />
        </g>`;
    case 'spark-explore':
      return `
        <g transform="${transform}">
          <circle cx="10" cy="10" r="7.5" ${common} />
          <polygon points="12.8,7.2 11.2,11.2 7.2,12.8 8.8,8.8" ${common} />
        </g>`;
    case 'fiber-radar':
      return `
        <g transform="${transform}">
          <circle cx="10" cy="10" r="2.2" fill="${strokeColor}" />
          <path d="M6.2 6.2 A5.5 5.5 0 0 0 6.2 13.8" ${common} />
          <path d="M13.8 6.2 A5.5 5.5 0 0 1 13.8 13.8" ${common} />
          <path d="M3.5 3.5 A9.2 9.2 0 0 0 3.5 16.5" ${common} />
          <path d="M16.5 3.5 A9.2 9.2 0 0 1 16.5 16.5" ${common} />
        </g>`;
    case 'vector-search':
      return `
        <g transform="${transform}">
          <circle cx="8.5" cy="8.5" r="5.5" ${common} />
          <line x1="12.6" y1="12.6" x2="17.5" y2="17.5" ${common} />
          <circle cx="8.5" cy="8.5" r="1.7" fill="${strokeColor}" />
        </g>`;
    case 'bot-rag':
      return `
        <g transform="${transform}">
          <rect x="3" y="6" width="14" height="10.5" rx="3" ${common} />
          <line x1="10" y1="2.5" x2="10" y2="6" ${common} />
          <circle cx="10" cy="2" r="1" fill="${strokeColor}" />
          <circle cx="7.3" cy="11" r="1.2" fill="${strokeColor}" />
          <circle cx="12.7" cy="11" r="1.2" fill="${strokeColor}" />
        </g>`;
    case 'book-library':
      return `
        <g transform="${transform}">
          <path d="M3 4.5 C5.5 3.5 8 3.8 10 5 C12 3.8 14.5 3.5 17 4.5 V16 C14.5 15 12 15.3 10 16.5 C8 15.3 5.5 15 3 16 Z" ${common} />
          <line x1="10" y1="5" x2="10" y2="16.5" ${common} />
        </g>`;
    case 'schema-grid':
      return `
        <g transform="${transform}">
          <rect x="2.5" y="3" width="6" height="5" rx="1.2" ${common} />
          <rect x="11.5" y="3" width="6" height="5" rx="1.2" ${common} />
          <rect x="7" y="12.5" width="6" height="5" rx="1.2" ${common} />
          <path d="M5.5 8 V10.2 H14.5 V8" ${common} />
          <line x1="10" y1="10.2" x2="10" y2="12.5" ${common} />
        </g>`;
    case 'globe-portfolio':
      return `
        <g transform="${transform}">
          <circle cx="10" cy="10" r="7.5" ${common} />
          <ellipse cx="10" cy="10" rx="3.4" ry="7.5" ${common} />
          <line x1="2.5" y1="10" x2="17.5" y2="10" ${common} />
        </g>`;
    case 'contact-linkedin':
      return `
        <g transform="${transform}">
          <rect x="2.5" y="2.5" width="15" height="15" rx="3" ${common} />
          <line x1="6.5" y1="8.8" x2="6.5" y2="14" ${common} />
          <circle cx="6.5" cy="6.2" r="0.9" fill="${strokeColor}" />
          <path d="M10 14 V8.8 M10 10.7 C10 9.4 11 8.8 12.2 8.8 C13.4 8.8 14 9.5 14 11 V14" ${common} />
        </g>`;
    case 'contact-mail':
      return `
        <g transform="${transform}">
          <rect x="2.5" y="4.5" width="15" height="11" rx="2" ${common} />
          <polyline points="3,5.5 10,11 17,5.5" ${common} />
        </g>`;
    case 'contact-lotus':
      return `
        <g transform="${transform}">
          <path d="M10 3.5 C12.5 7 12.5 11.5 10 15.5 C7.5 11.5 7.5 7 10 3.5 Z" ${common} />
          <path d="M10 15.5 C6 14 3.8 10.8 4 7 C7 8 9 11 10 15.5 Z" ${common} />
          <path d="M10 15.5 C14 14 16.2 10.8 16 7 C13 8 11 11 10 15.5 Z" ${common} />
        </g>`;
    default:
      throw new Error(`Unknown icon: ${iconName}`);
  }
}

function buildIntroCardSvg(card) {
  const width = 940;
  const height = 168;
  const pad = 28;
  const usable = width - pad * 2; // 884px
  const bioLines = wrapText(card.bio, 118, 2);
  const pills = layoutPills(card.pills, pad, 120, usable);

  const locationWidth = Math.ceil(card.location.length * 6.4 + 22);
  const locationX = width - pad - locationWidth;

  const bioMarkup = bioLines
    .map(
      (line, idx) =>
        `<text x="${pad}" y="${81 + idx * 19}" fill="${PALETTE.textSecondary}" font-family="${FONT_SANS}" font-size="13.5">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)}">
  ${renderCardShell({ uid: card.id, width, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <!-- Header -->
  <rect x="${pad}" y="20" width="38" height="38" rx="10" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart, pad + 9, 29)}
  <text x="${pad + 50}" y="36" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="17" font-weight="700">${escapeXml(card.title)}</text>
  <text x="${pad + 50}" y="54" fill="${PALETTE.textMuted}" font-family="${FONT_SANS}" font-size="12.5" font-weight="500">${escapeXml(card.subtitle)}</text>

  <rect x="${locationX}" y="22" width="${locationWidth}" height="24" rx="12" fill="${PALETTE.badgeBg}" stroke="${card.iconBorder}" stroke-width="1" />
  <text x="${locationX + locationWidth / 2}" y="37.5" text-anchor="middle" fill="${card.accentEnd}" font-family="${FONT_MONO}" font-size="10.5" font-weight="600">${escapeXml(card.location)}</text>

  <!-- Bio -->
  <g>
    ${bioMarkup}
  </g>

  <!-- Highlights -->
  <g>
    ${renderPillsMarkup(pills)}
  </g>
</svg>
`;
}

function buildAboutCardSvg(card) {
  const height = 238;
  let currentY = 82;
  const lineStep = 18.5;
  const bulletGap = 11;
  const bulletElements = [];

  for (const bullet of card.bullets) {
    const lines = wrapText(bullet, 54, 3);
    bulletElements.push(
      `<circle cx="${SIDE_PADDING + 5}" cy="${currentY - 4}" r="3.2" fill="${card.accentStart}" />`
    );
    lines.forEach((line, idx) => {
      bulletElements.push(
        `<text x="${SIDE_PADDING + 18}" y="${currentY + idx * lineStep}" fill="${PALETTE.textSecondary}" font-family="${FONT_SANS}" font-size="12.8">${escapeXml(line)}</text>`
      );
    });
    currentY += lines.length * lineStep + bulletGap;
  }

  const lastBaselineY = currentY - bulletGap - lineStep;
  if (lastBaselineY > height - 22) {
    throw new Error(`About card "${card.id}" overflows vertical height (lastBaselineY=${lastBaselineY})`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)}">
  ${renderCardShell({ uid: card.id, width: CARD_WIDTH, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <!-- Icon & Title -->
  <rect x="${SIDE_PADDING}" y="20" width="38" height="38" rx="10" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart, SIDE_PADDING + 9, 29)}
  <text x="74" y="44" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="16" font-weight="700">${escapeXml(card.title)}</text>

  <!-- Bullets -->
  <g>
    ${bulletElements.join('\n    ')}
  </g>
</svg>
`;
}

function buildServiceCardSvg(card) {
  const height = 220;
  const descLines = wrapText(card.description, MAX_DESC_CHARS, MAX_DESC_LINES);
  const pills = layoutPills(card.pills, SIDE_PADDING, 166);

  const descMarkup = descLines
    .map(
      (line, idx) =>
        `<text x="${SIDE_PADDING}" y="${88 + idx * 19}" fill="${PALETTE.textSecondary}" font-family="${FONT_SANS}" font-size="13">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)}">
  ${renderCardShell({ uid: card.id, width: CARD_WIDTH, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <!-- Icon Badge & Title -->
  <rect x="${SIDE_PADDING}" y="22" width="38" height="38" rx="10" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart)}
  <text x="74" y="46" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="16" font-weight="700">${escapeXml(card.title)}</text>

  <!-- Description -->
  <g>
    ${descMarkup}
  </g>

  <!-- Tech Pills -->
  <g>
    ${renderPillsMarkup(pills)}
  </g>
</svg>
`;
}

function buildStackCardSvg(card) {
  const height = 152;
  const pills = layoutPillsMultiRow(card.pills, SIDE_PADDING, 70, USABLE_WIDTH, 2);

  const headerText = card.subtitle
    ? `<text x="66" y="31" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="15" font-weight="700">${escapeXml(card.title)}</text>
  <text x="66" y="48" fill="${PALETTE.textMuted}" font-family="${FONT_SANS}" font-size="11.5" font-weight="500">${escapeXml(card.subtitle)}</text>`
    : `<text x="66" y="39" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">${escapeXml(card.title)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)}">
  ${renderCardShell({ uid: card.id, width: CARD_WIDTH, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <!-- Icon & Title -->
  <rect x="${SIDE_PADDING}" y="18" width="32" height="32" rx="9" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart, SIDE_PADDING + 8, 26, 0.8)}
  ${headerText}

  <!-- Stack Pills -->
  <g>
    ${renderPillsMarkup(pills)}
  </g>
</svg>
`;
}

function buildProjectCardSvg(card) {
  const height = 264;
  const descLines = wrapText(card.description, MAX_DESC_CHARS, MAX_DESC_LINES);
  const pills = layoutPills(card.pills, SIDE_PADDING, 168);

  const descMarkup = descLines
    .map(
      (line, idx) =>
        `<text x="${SIDE_PADDING}" y="${88 + idx * 19}" fill="${PALETTE.textSecondary}" font-family="${FONT_SANS}" font-size="13">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  const isProd = card.isProduction === true;
  const badgeText = card.badge;
  const badgeWidth = Math.ceil(badgeText.length * 6.4 + (isProd ? 28 : 18));
  const badgeX = CARD_WIDTH - SIDE_PADDING - badgeWidth;
  const badgeY = 23;
  const badgeStroke = isProd ? PALETTE.prodBorder : card.iconBorder;
  const badgeColor = isProd ? PALETTE.prodText : card.accentEnd;

  const badgeMarkup = isProd
    ? `
      <rect x="${badgeX}" y="${badgeY}" width="${badgeWidth}" height="22" rx="11" fill="${PALETTE.badgeBg}" stroke="${badgeStroke}" stroke-width="1" />
      <circle cx="${badgeX + 11}" cy="${badgeY + 11}" r="3" fill="${PALETTE.prodDot}" />
      <text x="${badgeX + 19}" y="${badgeY + 14.5}" fill="${badgeColor}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700">${escapeXml(badgeText)}</text>`
    : `
      <rect x="${badgeX}" y="${badgeY}" width="${badgeWidth}" height="22" rx="11" fill="${PALETTE.badgeBg}" stroke="${badgeStroke}" stroke-width="1" />
      <text x="${badgeX + badgeWidth / 2}" y="${badgeY + 14.5}" text-anchor="middle" fill="${badgeColor}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700">${escapeXml(badgeText)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)} — ${escapeXml(card.subtitle)}">
  ${renderCardShell({ uid: card.id, width: CARD_WIDTH, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <!-- Header: Icon, Title, Subtitle & Badge -->
  <rect x="${SIDE_PADDING}" y="22" width="38" height="38" rx="10" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart)}
  <text x="74" y="38" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="16" font-weight="700">${escapeXml(card.title)}</text>
  <text x="74" y="56" fill="${PALETTE.textMuted}" font-family="${FONT_SANS}" font-size="12" font-weight="500">${escapeXml(card.subtitle)}</text>
  ${badgeMarkup}

  <!-- Description -->
  <g>
    ${descMarkup}
  </g>

  <!-- Tech Pills -->
  <g>
    ${renderPillsMarkup(pills)}
  </g>

  <!-- Footer -->
  <line x1="${SIDE_PADDING}" y1="208" x2="${CARD_WIDTH - SIDE_PADDING}" y2="208" stroke="${PALETTE.divider}" stroke-width="1" />
  <text x="${SIDE_PADDING}" y="233" fill="${PALETTE.textMuted}" font-family="${FONT_MONO}" font-size="11">${escapeXml(card.footerLeft)}</text>
  <text x="${CARD_WIDTH - SIDE_PADDING}" y="233" text-anchor="end" fill="${card.accentEnd}" font-family="${FONT_SANS}" font-size="12" font-weight="600">Ver repositorio ↗</text>
</svg>
`;
}

function buildContactCardSvg(card) {
  const height = 88;
  const pad = 20;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)} — ${escapeXml(card.subtitle)}">
  ${renderCardShell({ uid: card.id, width: CARD_WIDTH, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <rect x="${pad}" y="21" width="38" height="38" rx="10" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart, pad + 9, 30)}
  <text x="70" y="37" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="15" font-weight="700">${escapeXml(card.title)}</text>
  <text x="70" y="55" fill="${PALETTE.textMuted}" font-family="${FONT_MONO}" font-size="11.5">${escapeXml(card.subtitle)}</text>
  <text x="${CARD_WIDTH - pad}" y="45" text-anchor="end" fill="${card.accentEnd}" font-family="${FONT_SANS}" font-size="12" font-weight="600">${escapeXml(card.cta)}</text>
</svg>
`;
}

const INTRO_CARD = {
  id: 'section-intro',
  filename: 'section-intro.svg',
  title: 'Henrik Anderson Oloroso García',
  subtitle: 'Técnico en Desarrollo de Software · Lotus Neo',
  location: 'Ciudad de Guatemala, GT',
  bio: 'Profesional curioso enfocado en resultados medibles. Construyo APIs REST modulares con Node.js y Express, bases de datos PostgreSQL y MySQL, entornos en Docker y automatizaciones con IA (n8n, Qdrant y Google Gemini).',
  pills: ['Node.js & Express', 'PostgreSQL & MySQL', 'Docker', 'n8n & RAG', 'Qdrant & Gemini', 'Inglés C1'],
  accentStart: '#0891B2',
  accentEnd: '#22C55E',
  iconBg: 'rgba(8, 145, 178, 0.14)',
  iconBorder: 'rgba(8, 145, 178, 0.38)',
  icon: 'terminal-brand'
};

const ABOUT_CARDS = [
  {
    id: 'about-engineering',
    filename: 'about-engineering.svg',
    title: 'Enfoque Técnico',
    bullets: [
      'APIs REST con Node.js y Express: arquitectura por capas, validación estricta, middlewares y JWT.',
      'Modelado y normalización en PostgreSQL y MySQL, con procedimientos almacenados PL/pgSQL y triggers.',
      'Contenedores reproducibles con Docker y flujos de IA aplicada con n8n, Qdrant y Google Gemini.'
    ],
    accentStart: '#06B6D4',
    accentEnd: '#0891B2',
    iconBg: 'rgba(6, 182, 212, 0.12)',
    iconBorder: 'rgba(6, 182, 212, 0.35)',
    icon: 'layers-api'
  },
  {
    id: 'about-profile',
    filename: 'about-profile.svg',
    title: 'Trayectoria & Perfil',
    bullets: [
      'Experiencia en soporte técnico, diagnóstico de equipos e inventarios digitales en el Ministerio de la Defensa Nacional.',
      'Idiomas: Español (Nativo) e Inglés C1 con capacidad técnica y fluidez profesional.',
      'Visión: construir software limpio, eficiente y escalable con proyección hacia la ciberseguridad.'
    ],
    accentStart: '#22C55E',
    accentEnd: '#10B981',
    iconBg: 'rgba(34, 197, 94, 0.12)',
    iconBorder: 'rgba(34, 197, 94, 0.35)',
    icon: 'compass-user'
  }
];

const SERVICE_CARDS = [
  {
    id: 'service-backend',
    filename: 'service-backend.svg',
    title: 'APIs REST & Arquitectura Backend',
    description:
      'Diseño de APIs REST modulares con Node.js y Express en arquitectura por capas, autenticación JWT, RBAC, validación estricta y manejo centralizado de errores.',
    pills: ['Node.js', 'Express 5', 'JavaScript', 'JWT / RBAC'],
    accentStart: '#22C55E',
    accentEnd: '#10B981',
    iconBg: 'rgba(34, 197, 94, 0.12)',
    iconBorder: 'rgba(34, 197, 94, 0.35)',
    icon: 'layers-api'
  },
  {
    id: 'service-databases',
    filename: 'service-databases.svg',
    title: 'Ingeniería de Datos & SQL-First',
    description:
      'Modelado relacional desde requisitos de negocio, normalización, separación DDL/DML/DQL, procedimientos PL/pgSQL y triggers en PostgreSQL y MySQL.',
    pills: ['PostgreSQL', 'PL/pgSQL', 'MySQL 8', 'DDL / DML'],
    accentStart: '#06B6D4',
    accentEnd: '#0891B2',
    iconBg: 'rgba(6, 182, 212, 0.12)',
    iconBorder: 'rgba(6, 182, 212, 0.35)',
    icon: 'database-sql'
  },
  {
    id: 'service-ai-automation',
    filename: 'service-ai-automation.svg',
    title: 'IA Aplicada, RAG & Automatización',
    description:
      'Búsqueda semántica con embeddings de Google Gemini y Qdrant, asistentes RAG con rol inalterable y orquestación de flujos empresariales en n8n.',
    pills: ['Qdrant', 'Gemini API', 'n8n', 'Prompt Eng.'],
    accentStart: '#8B5CF6',
    accentEnd: '#6366F1',
    iconBg: 'rgba(139, 92, 246, 0.12)',
    iconBorder: 'rgba(139, 92, 246, 0.35)',
    icon: 'ai-nodes'
  },
  {
    id: 'service-devops-security',
    filename: 'service-devops-security.svg',
    title: 'Docker, Cloud & Ciberseguridad',
    description:
      'Entornos reproducibles con Docker Compose, despliegues desacoplados en nube, protección en frontera con CORS y rate limiting, y pruebas HTTP en Bruno.',
    pills: ['Docker', 'JWT / CORS', 'Rate Limit', 'Bruno'],
    accentStart: '#F59E0B',
    accentEnd: '#EA580C',
    iconBg: 'rgba(245, 158, 11, 0.12)',
    iconBorder: 'rgba(245, 158, 11, 0.35)',
    icon: 'shield-lock'
  }
];

const STACK_CARDS = [
  {
    id: 'stack-backend',
    filename: 'stack-backend.svg',
    title: 'Backend & Lenguajes',
    pills: ['JavaScript', 'Node.js', 'Express.js', 'Python', 'ES Modules'],
    accentStart: '#22C55E',
    accentEnd: '#10B981',
    iconBg: 'rgba(34, 197, 94, 0.12)',
    iconBorder: 'rgba(34, 197, 94, 0.35)',
    icon: 'layers-api'
  },
  {
    id: 'stack-databases',
    filename: 'stack-databases.svg',
    title: 'Bases de Datos & Vectorial',
    pills: ['PostgreSQL', 'PL/pgSQL', 'MySQL', 'Qdrant', 'MongoDB', 'pgAdmin 4'],
    accentStart: '#06B6D4',
    accentEnd: '#0891B2',
    iconBg: 'rgba(6, 182, 212, 0.12)',
    iconBorder: 'rgba(6, 182, 212, 0.35)',
    icon: 'database-sql'
  },
  {
    id: 'stack-devops',
    filename: 'stack-devops.svg',
    title: 'DevOps, Testing & Control',
    pills: ['Docker', 'Git', 'GitHub', 'Bruno', 'Postman', 'Insomnia'],
    accentStart: '#3B82F6',
    accentEnd: '#0EA5E9',
    iconBg: 'rgba(59, 130, 246, 0.12)',
    iconBorder: 'rgba(59, 130, 246, 0.35)',
    icon: 'box-container'
  },
  {
    id: 'stack-frontend',
    filename: 'stack-frontend.svg',
    title: 'Frontend & Maquetación',
    pills: ['HTML5', 'CSS3', 'Bootstrap', 'Tailwind CSS', 'Vanilla JS'],
    accentStart: '#F97316',
    accentEnd: '#F59E0B',
    iconBg: 'rgba(249, 115, 22, 0.12)',
    iconBorder: 'rgba(249, 115, 22, 0.35)',
    icon: 'layout-grid'
  },
  {
    id: 'stack-ai',
    filename: 'stack-ai.svg',
    title: 'Automatización & IA',
    pills: ['n8n', 'Google Gemini', 'Telegram API', 'Google Sheets', 'Prompt Eng.'],
    accentStart: '#8B5CF6',
    accentEnd: '#6366F1',
    iconBg: 'rgba(139, 92, 246, 0.12)',
    iconBorder: 'rgba(139, 92, 246, 0.35)',
    icon: 'ai-nodes'
  },
  {
    id: 'stack-exploring',
    filename: 'stack-exploring.svg',
    title: 'En Descubrimiento & Práctica',
    subtitle: 'Tecnologías en exploración y práctica continua',
    pills: ['TypeScript', 'C++'],
    accentStart: '#64748B',
    accentEnd: '#06B6D4',
    iconBg: 'rgba(100, 116, 139, 0.14)',
    iconBorder: 'rgba(100, 116, 139, 0.38)',
    icon: 'spark-explore'
  }
];

const PROJECT_CARDS = [
  {
    id: 'project-orion-link',
    filename: 'project-orion-link.svg',
    title: 'Orion Link',
    subtitle: 'CRM Soporte Técnico & Operaciones ISP (FTTH)',
    badge: 'PRODUCCIÓN',
    isProduction: true,
    description:
      'Plataforma fullstack 100% OOP para fibra óptica con diagnóstico óptico remoto (dBm), correlación de fallas en Cajas NAP, despacho de cuadrillas y RBAC de 4 roles.',
    pills: ['Node.js OOP', 'Express 5', 'MySQL 8', 'Docker'],
    footerLeft: 'orion-link.netlify.app',
    accentStart: '#06B6D4',
    accentEnd: '#38BDF8',
    iconBg: 'rgba(6, 182, 212, 0.12)',
    iconBorder: 'rgba(6, 182, 212, 0.35)',
    icon: 'fiber-radar'
  },
  {
    id: 'project-qtrail',
    filename: 'project-qtrail.svg',
    title: 'QTrail',
    subtitle: 'Notas con Búsqueda Semántica Híbrida',
    badge: 'IA · VECTORIAL',
    isProduction: false,
    description:
      'API REST por capas y app web bitema que combina embeddings vectoriales de Google Gemini con Qdrant para búsqueda por similitud y filtrado por índice de keywords.',
    pills: ['Node.js', 'Express 5', 'Qdrant', 'Gemini API'],
    footerLeft: 'Anderson-Oloroso/qtrail',
    accentStart: '#8B5CF6',
    accentEnd: '#A78BFA',
    iconBg: 'rgba(139, 92, 246, 0.12)',
    iconBorder: 'rgba(139, 92, 246, 0.35)',
    icon: 'vector-search'
  },
  {
    id: 'project-minerva-lib',
    filename: 'project-minerva-lib.svg',
    title: 'Minerva Lib',
    subtitle: 'Gestión Bibliotecaria & Catálogo Fullstack',
    badge: 'PRODUCCIÓN',
    isProduction: true,
    description:
      'Plataforma de catálogo literario, préstamos y ventas conectada a API REST con JWT + Passport, control de acceso por roles, MySQL y despliegue en Docker.',
    pills: ['Node.js', 'Express 5', 'MySQL', 'Docker'],
    footerLeft: 'minerva-lib.netlify.app',
    accentStart: '#F4B942',
    accentEnd: '#D97706',
    iconBg: 'rgba(244, 185, 66, 0.12)',
    iconBorder: 'rgba(244, 185, 66, 0.35)',
    icon: 'book-library'
  },
  {
    id: 'project-tessa',
    filename: 'project-tessa.svg',
    title: 'Tessa',
    subtitle: 'Asistente RAG Empresarial con Memoria',
    badge: 'RAG · n8n',
    isProduction: false,
    description:
      'Chatbot empresarial para Tech Solutions orquestado en n8n con recuperación semántica en Qdrant, historial persistente en MongoDB y System Prompt de rol inalterable.',
    pills: ['n8n', 'Google Gemini', 'Qdrant', 'MongoDB'],
    footerLeft: 'Anderson-Oloroso/tessa',
    accentStart: '#22C55E',
    accentEnd: '#10B981',
    iconBg: 'rgba(34, 197, 94, 0.12)',
    iconBorder: 'rgba(34, 197, 94, 0.35)',
    icon: 'bot-rag'
  },
  {
    id: 'project-tech-zone',
    filename: 'project-tech-zone.svg',
    title: 'TechZone',
    subtitle: 'Ingeniería de Datos Relacional SQL-First',
    badge: 'SQL-FIRST',
    isProduction: false,
    description:
      'Modelo de base de datos normalizado desde requisitos de negocio con separación rigurosa en capas DDL, DML, procedimientos almacenados PL/pgSQL y consultas DQL.',
    pills: ['PostgreSQL', 'PL/pgSQL', 'DDL / DML', 'DQL'],
    footerLeft: 'Anderson-Oloroso/tech-zone',
    accentStart: '#3B82F6',
    accentEnd: '#0EA5E9',
    iconBg: 'rgba(59, 130, 246, 0.12)',
    iconBorder: 'rgba(59, 130, 246, 0.35)',
    icon: 'schema-grid'
  },
  {
    id: 'project-portfolio',
    filename: 'project-portfolio.svg',
    title: 'Portafolio Multi-Fase',
    subtitle: 'Web Estática, Hub 3D & Aventura Cyberpunk',
    badge: 'PRODUCCIÓN',
    isProduction: true,
    description:
      'Experiencia interactiva bilingüe ES/EN en Vanilla JS ESM con vista profesional, hub 3D, fase runner cyberpunk y sistema gamificado Protocolo Núcleo.',
    pills: ['HTML5', 'CSS3', 'Vanilla JS', 'i18n ES/EN'],
    footerLeft: 'anderson-oloroso.github.io/portfolio',
    accentStart: '#F97316',
    accentEnd: '#F59E0B',
    iconBg: 'rgba(249, 115, 22, 0.12)',
    iconBorder: 'rgba(249, 115, 22, 0.35)',
    icon: 'globe-portfolio'
  }
];

const CONTACT_CARDS = [
  {
    id: 'contact-linkedin',
    filename: 'contact-linkedin.svg',
    title: 'LinkedIn',
    subtitle: 'linkedin.com/in/Anderson-oloroso',
    cta: 'Conectar ↗',
    accentStart: '#0A66C2',
    accentEnd: '#38BDF8',
    iconBg: 'rgba(10, 102, 194, 0.14)',
    iconBorder: 'rgba(10, 102, 194, 0.38)',
    icon: 'contact-linkedin'
  },
  {
    id: 'contact-gmail',
    filename: 'contact-gmail.svg',
    title: 'Correo Electrónico',
    subtitle: 'o.and871@gmail.com',
    cta: 'Escribir ↗',
    accentStart: '#EA4335',
    accentEnd: '#F97316',
    iconBg: 'rgba(234, 67, 53, 0.14)',
    iconBorder: 'rgba(234, 67, 53, 0.38)',
    icon: 'contact-mail'
  },
  {
    id: 'contact-lotusneo',
    filename: 'contact-lotusneo.svg',
    title: 'Lotus Neo',
    subtitle: 'lotusneo.dev',
    cta: 'Visitar ↗',
    accentStart: '#0891B2',
    accentEnd: '#06B6D4',
    iconBg: 'rgba(8, 145, 178, 0.14)',
    iconBorder: 'rgba(8, 145, 178, 0.38)',
    icon: 'contact-lotus'
  },
  {
    id: 'contact-portfolio',
    filename: 'contact-portfolio.svg',
    title: 'Portafolio Web',
    subtitle: 'anderson-oloroso.github.io/portfolio',
    cta: 'Explorar ↗',
    accentStart: '#22C55E',
    accentEnd: '#10B981',
    iconBg: 'rgba(34, 197, 94, 0.14)',
    iconBorder: 'rgba(34, 197, 94, 0.38)',
    icon: 'globe-portfolio'
  }
];

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  const writes = [
    writeFile(resolve(OUTPUT_DIR, INTRO_CARD.filename), buildIntroCardSvg(INTRO_CARD), 'utf8')
  ];

  for (const card of ABOUT_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildAboutCardSvg(card), 'utf8'));
  }

  for (const card of SERVICE_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildServiceCardSvg(card), 'utf8'));
  }

  for (const card of STACK_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildStackCardSvg(card), 'utf8'));
  }

  for (const card of PROJECT_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildProjectCardSvg(card), 'utf8'));
  }

  for (const card of CONTACT_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildContactCardSvg(card), 'utf8'));
  }

  await Promise.all(writes);
  console.log(
    `Generated ${writes.length} SVG cards (1 intro, ${ABOUT_CARDS.length} about, ${SERVICE_CARDS.length} service, ${STACK_CARDS.length} stack, ${PROJECT_CARDS.length} project, ${CONTACT_CARDS.length} contact) in ${OUTPUT_DIR}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
