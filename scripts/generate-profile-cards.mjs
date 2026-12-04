#!/usr/bin/env node
/**
 * Pure-SVG Profile Card Generator for Anderson-Oloroso GitHub README
 * Generates refined dark-mode cards with vivid 6px gradient bottom borders,
 * upward ambient glow, corner dot-matrix detail, and accent-tinted pills.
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
  topHairline: 'rgba(255,255,255,0.07)',
  divider: '#21262D',
  pillBg: '#161B22',
  pillText: '#D2D9E0',
  textPrimary: '#E6EDF3',
  textSecondary: '#9BA6B2',
  textMuted: '#7D8590',
  badgeBg: '#161B22',
  prodDot: '#22C55E',
  prodText: '#56D364',
  prodBorder: 'rgba(34, 197, 94, 0.38)'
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

function layoutPills(labels, startX = SIDE_PADDING, y = 166, maxWidth = USABLE_WIDTH) {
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

function renderPillsMarkup(pills, pillBorder) {
  return pills
    .map(
      (pill) => `
    <g>
      <rect x="${pill.x}" y="${pill.y}" width="${pill.width}" height="${pill.height}" rx="6" fill="${PALETTE.pillBg}" stroke="${pillBorder}" stroke-width="1" />
      <text x="${pill.x + pill.width / 2}" y="${pill.y + 15.5}" text-anchor="middle" fill="${PALETTE.pillText}" font-family="${FONT_MONO}" font-size="10.5" font-weight="500">${escapeXml(pill.label)}</text>
    </g>`
    )
    .join('');
}

function renderDotMatrix(width, accentColor) {
  const dots = [];
  const baseX = width - 26;
  const baseY = 10;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      dots.push(
        `<circle cx="${baseX + col * 6}" cy="${baseY + row * 6}" r="1.3" fill="${accentColor}" fill-opacity="0.18" />`
      );
    }
  }
  return `<g>${dots.join('')}</g>`;
}

function renderCardShell({ uid, width, height, accentStart, accentEnd, withDots = true }) {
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
      <stop offset="0%" stop-color="${accentStart}" stop-opacity="0.18" />
      <stop offset="100%" stop-color="${accentStart}" stop-opacity="0" />
    </linearGradient>
    <clipPath id="clip-${uid}">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" />
    </clipPath>
  </defs>

  <g clip-path="url(#clip-${uid})">
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#bg-${uid})" />
    <rect x="0" y="${height - 42}" width="${width}" height="36" fill="url(#glow-${uid})" />
    <rect x="0" y="${height - 6}" width="${width}" height="6" fill="url(#accent-${uid})" />
    <line x1="16" y1="1.5" x2="${width - 16}" y2="1.5" stroke="${PALETTE.topHairline}" stroke-width="1" />
    ${withDots ? renderDotMatrix(width, accentStart) : ''}
  </g>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="none" stroke="${PALETTE.border}" stroke-width="1" />`;
}

function renderIcon(iconName, strokeColor, tx = 33, ty = 31) {
  const common = `fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  const transform = `translate(${tx}, ${ty})`;

  switch (iconName) {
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
    case 'lotus-lab':
      return `
        <g transform="${transform}">
          <path d="M10 3.2 C12.7 7 12.7 11.8 10 16 C7.3 11.8 7.3 7 10 3.2 Z" ${common} />
          <path d="M10 16 C5.8 14.4 3.4 11 3.7 7 C6.9 8.2 9 11.2 10 16 Z" ${common} />
          <path d="M10 16 C14.2 14.4 16.6 11 16.3 7 C13.1 8.2 11 11.2 10 16 Z" ${common} />
        </g>`;
    default:
      throw new Error(`Unknown icon: ${iconName}`);
  }
}

function buildDividerSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 940 6" width="100%" role="presentation">
  <defs>
    <linearGradient id="div-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0D1117" stop-opacity="0" />
      <stop offset="30%" stop-color="#0891B2" stop-opacity="0.85" />
      <stop offset="70%" stop-color="#22C55E" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#0D1117" stop-opacity="0" />
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="940" height="6" rx="3" fill="url(#div-grad)" fill-opacity="0.22" />
  <rect x="0" y="2" width="940" height="2" rx="1" fill="url(#div-grad)" />
</svg>
`;
}

function buildStatTileSvg(tile) {
  const width = 300;
  const height = 84;
  const pad = 18;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeXml(tile.eyebrow)}: ${escapeXml(tile.value)}">
  ${renderCardShell({ uid: tile.id, width, height, accentStart: tile.accentStart, accentEnd: tile.accentEnd })}

  <text x="${pad}" y="23" fill="${tile.accentEnd}" font-family="${FONT_MONO}" font-size="9.5" font-weight="700" letter-spacing="0.8">${escapeXml(tile.eyebrow)}</text>
  <text x="${pad}" y="45" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">${escapeXml(tile.value)}</text>
  <text x="${pad}" y="64" fill="${PALETTE.textMuted}" font-family="${FONT_SANS}" font-size="11.5">${escapeXml(tile.sub)}</text>
</svg>
`;
}

function buildServiceCardSvg(card) {
  const height = 224;
  const descLines = wrapText(card.description, MAX_DESC_CHARS, MAX_DESC_LINES);
  const pills = layoutPills(card.pills, SIDE_PADDING, 168);

  const tagWidth = Math.ceil(card.tag.length * 6.5 + 18);
  const tagX = CARD_WIDTH - SIDE_PADDING - tagWidth;
  const tagY = 25;

  const descMarkup = descLines
    .map(
      (line, idx) =>
        `<text x="${SIDE_PADDING}" y="${89 + idx * 19}" fill="${PALETTE.textSecondary}" font-family="${FONT_SANS}" font-size="13">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)}">
  ${renderCardShell({ uid: card.id, width: CARD_WIDTH, height, accentStart: card.accentStart, accentEnd: card.accentEnd })}

  <!-- Icon Badge, Title & Category Tag -->
  <rect x="${SIDE_PADDING}" y="22" width="38" height="38" rx="10" fill="${card.iconBg}" stroke="${card.iconBorder}" stroke-width="1" />
  ${renderIcon(card.icon, card.accentStart)}
  <text x="74" y="46" fill="${PALETTE.textPrimary}" font-family="${FONT_SANS}" font-size="15" font-weight="700">${escapeXml(card.title)}</text>
  <rect x="${tagX}" y="${tagY}" width="${tagWidth}" height="20" rx="10" fill="${PALETTE.badgeBg}" stroke="${card.pillBorder}" stroke-width="1" />
  <text x="${tagX + tagWidth / 2}" y="${tagY + 13.5}" text-anchor="middle" fill="${card.accentEnd}" font-family="${FONT_MONO}" font-size="9" font-weight="700">${escapeXml(card.tag)}</text>

  <!-- Description -->
  <g>
    ${descMarkup}
  </g>

  <!-- Tech Pills -->
  <g>
    ${renderPillsMarkup(pills, card.pillBorder)}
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
  const badgeStroke = isProd ? PALETTE.prodBorder : card.pillBorder;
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
    ${renderPillsMarkup(pills, card.pillBorder)}
  </g>

  <!-- Footer -->
  <line x1="${SIDE_PADDING}" y1="208" x2="${CARD_WIDTH - SIDE_PADDING}" y2="208" stroke="${PALETTE.divider}" stroke-width="1" />
  <text x="${SIDE_PADDING}" y="233" fill="${PALETTE.textMuted}" font-family="${FONT_MONO}" font-size="11">${escapeXml(card.footerLeft)}</text>
  <text x="${CARD_WIDTH - SIDE_PADDING}" y="233" text-anchor="end" fill="${card.accentEnd}" font-family="${FONT_SANS}" font-size="12" font-weight="600">Ver repositorio ↗</text>
</svg>
`;
}

const STAT_TILES = [
  {
    id: 'stat-focus',
    filename: 'stat-focus.svg',
    eyebrow: 'ESPECIALIDAD',
    value: 'APIs REST · SQL · IA',
    sub: 'Node.js, Express y Datos',
    accentStart: '#06B6D4',
    accentEnd: '#38BDF8'
  },
  {
    id: 'stat-architecture',
    filename: 'stat-architecture.svg',
    eyebrow: 'ARQUITECTURA',
    value: 'Modular · SQL-First',
    sub: 'Docker, Capas y Seguridad',
    accentStart: '#22C55E',
    accentEnd: '#34D399'
  },
  {
    id: 'stat-profile',
    filename: 'stat-profile.svg',
    eyebrow: 'IDIOMAS & BASE',
    value: 'ES Nativo · EN C1',
    sub: 'Ciudad de Guatemala, GT',
    accentStart: '#8B5CF6',
    accentEnd: '#A78BFA'
  }
];

const SERVICE_CARDS = [
  {
    id: 'service-backend',
    filename: 'service-backend.svg',
    title: 'APIs REST & Arquitectura Backend',
    tag: 'BACKEND',
    description:
      'Diseño de APIs REST modulares con Node.js y Express en arquitectura por capas, autenticación JWT, RBAC, validación estricta y manejo centralizado de errores.',
    pills: ['Node.js', 'Express 5', 'JavaScript', 'JWT / RBAC'],
    accentStart: '#22C55E',
    accentEnd: '#10B981',
    iconBg: 'rgba(34, 197, 94, 0.13)',
    iconBorder: 'rgba(34, 197, 94, 0.38)',
    pillBorder: 'rgba(34, 197, 94, 0.28)',
    icon: 'layers-api'
  },
  {
    id: 'service-databases',
    filename: 'service-databases.svg',
    title: 'Ingeniería de Datos & SQL-First',
    tag: 'DATOS',
    description:
      'Modelado relacional desde requisitos de negocio, normalización, separación DDL/DML/DQL, procedimientos PL/pgSQL y triggers en PostgreSQL y MySQL.',
    pills: ['PostgreSQL', 'PL/pgSQL', 'MySQL 8', 'DDL / DML'],
    accentStart: '#06B6D4',
    accentEnd: '#0891B2',
    iconBg: 'rgba(6, 182, 212, 0.13)',
    iconBorder: 'rgba(6, 182, 212, 0.38)',
    pillBorder: 'rgba(6, 182, 212, 0.28)',
    icon: 'database-sql'
  },
  {
    id: 'service-ai-automation',
    filename: 'service-ai-automation.svg',
    title: 'IA Aplicada, RAG & Automatización',
    tag: 'IA & RAG',
    description:
      'Búsqueda semántica con embeddings de Google Gemini y Qdrant, asistentes RAG con rol inalterable y orquestación de flujos empresariales en n8n.',
    pills: ['Qdrant', 'Gemini API', 'n8n', 'Prompt Eng.'],
    accentStart: '#8B5CF6',
    accentEnd: '#6366F1',
    iconBg: 'rgba(139, 92, 246, 0.13)',
    iconBorder: 'rgba(139, 92, 246, 0.38)',
    pillBorder: 'rgba(139, 92, 246, 0.28)',
    icon: 'ai-nodes'
  },
  {
    id: 'service-devops-security',
    filename: 'service-devops-security.svg',
    title: 'Docker, Cloud & Ciberseguridad',
    tag: 'INFRA',
    description:
      'Entornos reproducibles con Docker Compose, despliegues desacoplados en nube, protección en frontera con CORS y rate limiting, y pruebas HTTP en Bruno.',
    pills: ['Docker', 'JWT / CORS', 'Rate Limit', 'Bruno'],
    accentStart: '#F59E0B',
    accentEnd: '#EA580C',
    iconBg: 'rgba(245, 158, 11, 0.13)',
    iconBorder: 'rgba(245, 158, 11, 0.38)',
    pillBorder: 'rgba(245, 158, 11, 0.28)',
    icon: 'shield-lock'
  }
];

const PROJECT_CARDS = [
  {
    id: 'project-orion-link',
    filename: 'project-orion-link.svg',
    title: 'Orion Link',
    subtitle: 'CRM Soporte Técnico & Operaciones ISP (FTTH)',
    badge: 'FULLSTACK · FTTH',
    isProduction: false,
    description:
      'Plataforma fullstack 100% OOP para fibra óptica con diagnóstico óptico remoto (dBm), correlación de fallas en Cajas NAP, despacho de cuadrillas y RBAC de 4 roles.',
    pills: ['Node.js OOP', 'Express 5', 'MySQL 8', 'Docker'],
    footerLeft: 'Anderson-Oloroso/orion-link-backend',
    accentStart: '#06B6D4',
    accentEnd: '#38BDF8',
    iconBg: 'rgba(6, 182, 212, 0.13)',
    iconBorder: 'rgba(6, 182, 212, 0.38)',
    pillBorder: 'rgba(6, 182, 212, 0.28)',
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
    iconBg: 'rgba(139, 92, 246, 0.13)',
    iconBorder: 'rgba(139, 92, 246, 0.38)',
    pillBorder: 'rgba(139, 92, 246, 0.28)',
    icon: 'vector-search'
  },
  {
    id: 'project-minerva-lib',
    filename: 'project-minerva-lib.svg',
    title: 'Minerva Lib',
    subtitle: 'Gestión Bibliotecaria & Catálogo Fullstack',
    badge: 'FULLSTACK · WEB',
    isProduction: false,
    description:
      'Plataforma de catálogo literario, préstamos y ventas conectada a API REST con JWT + Passport, control de acceso por roles, MySQL y despliegue en Docker.',
    pills: ['Node.js', 'Express 5', 'MySQL', 'Docker'],
    footerLeft: 'Anderson-Oloroso/minerva-lib',
    accentStart: '#F4B942',
    accentEnd: '#D97706',
    iconBg: 'rgba(244, 185, 66, 0.13)',
    iconBorder: 'rgba(244, 185, 66, 0.38)',
    pillBorder: 'rgba(244, 185, 66, 0.28)',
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
    iconBg: 'rgba(34, 197, 94, 0.13)',
    iconBorder: 'rgba(34, 197, 94, 0.38)',
    pillBorder: 'rgba(34, 197, 94, 0.28)',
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
    iconBg: 'rgba(59, 130, 246, 0.13)',
    iconBorder: 'rgba(59, 130, 246, 0.38)',
    pillBorder: 'rgba(59, 130, 246, 0.28)',
    icon: 'schema-grid'
  },
  {
    id: 'project-lotusneo',
    filename: 'project-lotusneo.svg',
    title: 'Lotus Neo',
    subtitle: 'Laboratorio de Ingeniería de Software',
    badge: 'MARCA · WEB',
    isProduction: false,
    description:
      'Landing institucional ligera sin dependencias que centraliza el ecosistema de soluciones backend, bases de datos y automatizaciones con soporte bitema y bilingüe ES/EN.',
    pills: ['HTML5', 'CSS3 Bitema', 'Vanilla JS', 'i18n ES/EN'],
    footerLeft: 'Anderson-Oloroso/lotusneo',
    accentStart: '#F97316',
    accentEnd: '#F59E0B',
    iconBg: 'rgba(249, 115, 22, 0.13)',
    iconBorder: 'rgba(249, 115, 22, 0.38)',
    pillBorder: 'rgba(249, 115, 22, 0.28)',
    icon: 'lotus-lab'
  }
];

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  const writes = [
    writeFile(resolve(OUTPUT_DIR, 'divider-accent.svg'), buildDividerSvg(), 'utf8')
  ];

  for (const tile of STAT_TILES) {
    writes.push(writeFile(resolve(OUTPUT_DIR, tile.filename), buildStatTileSvg(tile), 'utf8'));
  }

  for (const card of SERVICE_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildServiceCardSvg(card), 'utf8'));
  }

  for (const card of PROJECT_CARDS) {
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), buildProjectCardSvg(card), 'utf8'));
  }

  await Promise.all(writes);
  console.log(
    `Generated ${writes.length} SVGs (1 divider, ${STAT_TILES.length} stat tiles, ${SERVICE_CARDS.length} service cards, ${PROJECT_CARDS.length} project cards) in ${OUTPUT_DIR}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
