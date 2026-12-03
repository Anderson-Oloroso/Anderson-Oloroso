#!/usr/bin/env node
/**
 * Pure-SVG Profile Card Generator for Anderson-Oloroso GitHub README
 * Generates "Qué Hago" service cards and "Proyectos Destacados" cards
 * with rounded dark surfaces and colored gradient bottom borders.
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

/**
 * Deterministic word-wrapper with strict line length and line count assertions.
 */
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

/**
 * Calculates dynamic monospace pill layout and asserts usable width <= 412px.
 */
function layoutPills(labels, startX = SIDE_PADDING, y = 164) {
  let cursorX = startX;
  const items = labels.map((label) => {
    const width = Math.ceil(label.length * 6.9 + 20);
    const item = { label, x: cursorX, y, width, height: 24 };
    cursorX += width + PILL_GAP;
    return item;
  });

  const totalWidth = cursorX - PILL_GAP - startX;
  if (totalWidth > USABLE_WIDTH) {
    throw new Error(
      `Pill row [${labels.join(', ')}] width (${totalWidth}px) exceeds USABLE_WIDTH (${USABLE_WIDTH}px)`
    );
  }
  return items;
}

/**
 * Geometric 20x20 pure-SVG icon paths centered inside a 38x38 icon badge.
 * Each icon renders at (tx, ty) = (24 + 9, 22 + 9) = (33, 31).
 */
function renderIcon(iconName, strokeColor) {
  const common = `fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  switch (iconName) {
    case 'layers-api':
      return `
        <g transform="translate(33, 31)">
          <polygon points="10,2 18,6 10,10 2,6" ${common} />
          <polyline points="2,10 10,14 18,10" ${common} />
          <polyline points="2,14 10,18 18,14" ${common} />
        </g>`;
    case 'database-sql':
      return `
        <g transform="translate(33, 31)">
          <ellipse cx="10" cy="4.5" rx="7" ry="2.5" ${common} />
          <path d="M3 4.5 V10 C3 11.4 6.1 12.5 10 12.5 C13.9 12.5 17 11.4 17 10 V4.5" ${common} />
          <path d="M3 10 V15.5 C3 16.9 6.1 18 10 18 C13.9 18 17 16.9 17 15.5 V10" ${common} />
        </g>`;
    case 'ai-nodes':
      return `
        <g transform="translate(33, 31)">
          <line x1="10" y1="4.5" x2="4.5" y2="14.5" ${common} />
          <line x1="10" y1="4.5" x2="15.5" y2="14.5" ${common} />
          <line x1="4.5" y1="14.5" x2="15.5" y2="14.5" ${common} />
          <circle cx="10" cy="4.5" r="2.3" fill="${PALETTE.bgStart}" stroke="${strokeColor}" stroke-width="1.8" />
          <circle cx="4.5" cy="14.5" r="2.3" fill="${PALETTE.bgStart}" stroke="${strokeColor}" stroke-width="1.8" />
          <circle cx="15.5" cy="14.5" r="2.3" fill="${PALETTE.bgStart}" stroke="${strokeColor}" stroke-width="1.8" />
        </g>`;
    case 'shield-lock':
      return `
        <g transform="translate(33, 31)">
          <path d="M10 2 L17 4.8 V10 C17 14.3 13.9 17.5 10 18.6 C6.1 17.5 3 14.3 3 10 V4.8 Z" ${common} />
          <rect x="7.5" y="9.5" width="5" height="4" rx="1" ${common} />
          <path d="M8.5 9.5 V8 C8.5 7.1 9.2 6.4 10 6.4 C10.8 6.4 11.5 7.1 11.5 8 V9.5" ${common} />
        </g>`;
    case 'prism-vault':
      return `
        <g transform="translate(33, 31)">
          <polygon points="10,1.5 17.5,6 17.5,14 10,18.5 2.5,14 2.5,6" ${common} />
          <polyline points="2.5,6 10,10.5 17.5,6" ${common} />
          <line x1="10" y1="10.5" x2="10" y2="18.5" ${common} />
          <circle cx="10" cy="10.5" r="1.6" fill="${strokeColor}" />
        </g>`;
    case 'fiber-radar':
      return `
        <g transform="translate(33, 31)">
          <circle cx="10" cy="10" r="2.2" fill="${strokeColor}" />
          <path d="M6.2 6.2 A5.5 5.5 0 0 0 6.2 13.8" ${common} />
          <path d="M13.8 6.2 A5.5 5.5 0 0 1 13.8 13.8" ${common} />
          <path d="M3.5 3.5 A9.2 9.2 0 0 0 3.5 16.5" ${common} />
          <path d="M16.5 3.5 A9.2 9.2 0 0 1 16.5 16.5" ${common} />
        </g>`;
    case 'vector-search':
      return `
        <g transform="translate(33, 31)">
          <circle cx="8.5" cy="8.5" r="5.5" ${common} />
          <line x1="12.6" y1="12.6" x2="17.5" y2="17.5" ${common} />
          <circle cx="8.5" cy="8.5" r="1.7" fill="${strokeColor}" />
        </g>`;
    case 'bot-rag':
      return `
        <g transform="translate(33, 31)">
          <rect x="3" y="6" width="14" height="10.5" rx="3" ${common} />
          <line x1="10" y1="2.5" x2="10" y2="6" ${common} />
          <circle cx="10" cy="2" r="1" fill="${strokeColor}" />
          <circle cx="7.3" cy="11" r="1.2" fill="${strokeColor}" />
          <circle cx="12.7" cy="11" r="1.2" fill="${strokeColor}" />
        </g>`;
    case 'book-library':
      return `
        <g transform="translate(33, 31)">
          <path d="M3 4.5 C5.5 3.5 8 3.8 10 5 C12 3.8 14.5 3.5 17 4.5 V16 C14.5 15 12 15.3 10 16.5 C8 15.3 5.5 15 3 16 Z" ${common} />
          <line x1="10" y1="5" x2="10" y2="16.5" ${common} />
        </g>`;
    case 'schema-grid':
      return `
        <g transform="translate(33, 31)">
          <rect x="2.5" y="3" width="6" height="5" rx="1.2" ${common} />
          <rect x="11.5" y="3" width="6" height="5" rx="1.2" ${common} />
          <rect x="7" y="12.5" width="6" height="5" rx="1.2" ${common} />
          <path d="M5.5 8 V10.2 H14.5 V8" ${common} />
          <line x1="10" y1="10.2" x2="10" y2="12.5" ${common} />
        </g>`;
    default:
      throw new Error(`Unknown icon: ${iconName}`);
  }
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

function buildServiceCardSvg(card) {
  const height = 220;
  const uid = card.id;
  const descLines = wrapText(card.description, MAX_DESC_CHARS, MAX_DESC_LINES);
  const pills = layoutPills(card.pills, SIDE_PADDING, 166);

  const descMarkup = descLines
    .map(
      (line, idx) =>
        `<text x="${SIDE_PADDING}" y="${88 + idx * 19}" fill="${PALETTE.textSecondary}" font-family="${FONT_SANS}" font-size="13">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_WIDTH} ${height}" width="100%" role="img" aria-label="${escapeXml(card.title)}">
  <defs>
    <linearGradient id="bg-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${PALETTE.bgStart}" />
      <stop offset="100%" stop-color="${PALETTE.bgEnd}" />
    </linearGradient>
    <linearGradient id="accent-${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${card.accentStart}" />
      <stop offset="100%" stop-color="${card.accentEnd}" />
    </linearGradient>
    <linearGradient id="glow-${uid}" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="${card.accentStart}" stop-opacity="0.12" />
      <stop offset="100%" stop-color="${card.accentStart}" stop-opacity="0" />
    </linearGradient>
    <clipPath id="clip-${uid}">
      <rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${height - 1}" rx="14" />
    </clipPath>
  </defs>

  <g clip-path="url(#clip-${uid})">
    <rect x="0" y="0" width="${CARD_WIDTH}" height="${height}" fill="url(#bg-${uid})" />
    <rect x="0" y="${height - 37.5}" width="${CARD_WIDTH}" height="32" fill="url(#glow-${uid})" />
    <rect x="0" y="${height - 5.5}" width="${CARD_WIDTH}" height="5.5" fill="url(#accent-${uid})" />
    <line x1="16" y1="1.5" x2="${CARD_WIDTH - 16}" y2="1.5" stroke="${PALETTE.topHairline}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${height - 1}" rx="14" fill="none" stroke="${PALETTE.border}" stroke-width="1" />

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

function buildProjectCardSvg(card) {
  const height = 264;
  const uid = card.id;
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
  <defs>
    <linearGradient id="bg-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${PALETTE.bgStart}" />
      <stop offset="100%" stop-color="${PALETTE.bgEnd}" />
    </linearGradient>
    <linearGradient id="accent-${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${card.accentStart}" />
      <stop offset="100%" stop-color="${card.accentEnd}" />
    </linearGradient>
    <linearGradient id="glow-${uid}" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="${card.accentStart}" stop-opacity="0.12" />
      <stop offset="100%" stop-color="${card.accentStart}" stop-opacity="0" />
    </linearGradient>
    <clipPath id="clip-${uid}">
      <rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${height - 1}" rx="14" />
    </clipPath>
  </defs>

  <g clip-path="url(#clip-${uid})">
    <rect x="0" y="0" width="${CARD_WIDTH}" height="${height}" fill="url(#bg-${uid})" />
    <rect x="0" y="${height - 37.5}" width="${CARD_WIDTH}" height="32" fill="url(#glow-${uid})" />
    <rect x="0" y="${height - 5.5}" width="${CARD_WIDTH}" height="5.5" fill="url(#accent-${uid})" />
    <line x1="16" y1="1.5" x2="${CARD_WIDTH - 16}" y2="1.5" stroke="${PALETTE.topHairline}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${height - 1}" rx="14" fill="none" stroke="${PALETTE.border}" stroke-width="1" />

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

const SERVICE_CARDS = [
  {
    id: 'service-backend',
    filename: 'service-backend.svg',
    title: 'APIs REST & Arquitectura Backend',
    description:
      'Diseño de APIs REST modulares con Node.js, Express y TypeScript en arquitectura por capas, autenticación JWT, RBAC, validación estricta y manejo centralizado de errores.',
    pills: ['Node.js', 'Express 5', 'TypeScript', 'JWT / RBAC'],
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
      'Modelado relacional desde requisitos de negocio, normalización, seguridad Row-Level Security (RLS), procedimientos PL/pgSQL y triggers en PostgreSQL y MySQL.',
    pills: ['PostgreSQL', 'PL/pgSQL', 'MySQL 8', 'Prisma'],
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
      'Búsqueda semántica con embeddings de Google Gemini y Qdrant, asistentes RAG con rol inalterable y orquestación de flujos empresariales automatizados en n8n.',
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
      'Entornos reproducibles con Docker Compose, despliegues desacoplados en nube, arquitectura Zero-Knowledge, cifrado en cliente, rate limiting y pruebas en Bruno.',
    pills: ['Docker', 'Zero-Knowledge', 'Rate Limit', 'Bruno'],
    accentStart: '#F59E0B',
    accentEnd: '#EA580C',
    iconBg: 'rgba(245, 158, 11, 0.12)',
    iconBorder: 'rgba(245, 158, 11, 0.35)',
    icon: 'shield-lock'
  }
];

const PROJECT_CARDS = [
  {
    id: 'project-prisma-vault',
    filename: 'project-prisma-vault.svg',
    title: 'Prisma Vault',
    subtitle: 'Bóveda Personal Zero-Knowledge',
    badge: 'PRODUCCIÓN',
    isProduction: true,
    description:
      'Cifrado 100% cliente (Argon2id + XChaCha20-Poly1305), modelo Dual-Secret, 2FA WebAuthn/TOTP, PostgreSQL 17 con RLS y recuperación resiliente en 3 capas.',
    pills: ['TypeScript', 'React 19', 'Express 5', 'PostgreSQL 17'],
    footerLeft: 'prisma-vault.lotusneo.dev',
    accentStart: '#E11D48',
    accentEnd: '#F59E0B',
    iconBg: 'rgba(225, 29, 72, 0.13)',
    iconBorder: 'rgba(225, 29, 72, 0.35)',
    icon: 'prism-vault'
  },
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
  }
];

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  const writes = [];

  for (const card of SERVICE_CARDS) {
    const svg = buildServiceCardSvg(card);
    writes.push(writeFile(resolve(OUTPUT_DIR, card.filename), svg, 'utf8'));
  }

  for (const card of PROJECT_CARDS) {
    const filename = card.filename.endsWith('.svg') ? card.filename : `${card.filename}.svg`;
    const svg = buildProjectCardSvg(card);
    writes.push(writeFile(resolve(OUTPUT_DIR, filename), svg, 'utf8'));
  }

  await Promise.all(writes);
  console.log(
    `Generated ${SERVICE_CARDS.length} service cards and ${PROJECT_CARDS.length} project cards in ${OUTPUT_DIR}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
