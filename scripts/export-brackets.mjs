#!/usr/bin/env node
/**
 * Export white-background Landscape A4 (297mm x 210mm) bracket sheets (PDF + PNG)
 * for O-group and S-group, without standings tables.
 *
 * Usage:
 *   npm run export:brackets
 *   node scripts/export-brackets.mjs
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT_DIR, 'public/data/tournament.json');
const OUT_DIR = path.join(ROOT_DIR, 'exports');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findChromeBinary() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    '找不到 Google Chrome / Chromium，請設定 CHROME_PATH 環境變數後再執行。'
  );
}

const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const teamById = new Map(data.teams.map((t) => [t.id, t]));

// Export title: "第二屆 OSCAR x HAIX 羽球錦標賽 2026"
const exportTitle = data.title.includes('HAIX')
  ? data.title
  : data.title.replace(/OSCAR/i, 'OSCAR x HAIX');

function parseStartMin(hhmm) {
  const [h, m] = (hhmm || '14:00').split(':').map(Number);
  return h * 60 + m;
}
function fmtClock(totalMin) {
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function formatTimeRange(startTime, offsetMin, durationMin) {
  const base = parseStartMin(startTime);
  return `${fmtClock(base + offsetMin)}–${fmtClock(base + offsetMin + durationMin)}`;
}
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TROPHY_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;
const AWARD_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`;

function getSlotTeamName(slotId) {
  const tid = data.slotAssignments?.[slotId];
  if (!tid) return null;
  return teamById.get(tid)?.name ?? null;
}

function renderGroupCard(blockLabel, isCompact6) {
  const matches = data.matches
    .filter((m) => m.stage === 'group' && m.groupLabel === blockLabel)
    .sort((a, b) => a.startOffsetMin - b.startOffsetMin);

  const courts = Array.from(new Set(matches.map((m) => m.court))).join('/');
  const minStart = matches[0]?.startOffsetMin ?? 0;
  const maxEnd = matches.reduce(
    (mx, m) => Math.max(mx, m.startOffsetMin + m.durationMin),
    minStart
  );
  const metaText =
    matches.length > 0
      ? `場地 ${courts} · ${formatTimeRange(data.startTime, minStart, maxEnd - minStart)}`
      : '';
  const roundLabel = matches.length === 6 ? '四隊循環（6 局）' : '三隊循環（3 局）';
  const showPerRowCourt = new Set(matches.map((m) => m.court)).size > 1;

  const rowsHtml = matches
    .map((m) => {
      const slotA = m.sideA.slotId || m.sideA.label;
      const slotB = m.sideB.slotId || m.sideB.label;
      const nameA = m.sideA.slotId ? getSlotTeamName(m.sideA.slotId) : null;
      const nameB = m.sideB.slotId ? getSlotTeamName(m.sideB.slotId) : null;
      const s = m.scores?.[0];
      const hasScore = s && typeof s.a === 'number' && typeof s.b === 'number';
      const rowSub = showPerRowCourt
        ? `<span class="row-court-tag">場地${m.court}</span>`
        : '';

      return `
        <div class="group-row">
          <div class="group-matchup">
            <span class="team-token">
              <span class="slot-pill">${escapeHtml(slotA)}</span>
              ${nameA ? `<span class="team-name">${escapeHtml(nameA)}</span>` : ''}
            </span>
            <span class="vs-sep">vs</span>
            <span class="team-token">
              <span class="slot-pill">${escapeHtml(slotB)}</span>
              ${nameB ? `<span class="team-name">${escapeHtml(nameB)}</span>` : ''}
            </span>
            ${rowSub}
          </div>
          <div class="group-score ${hasScore ? 'has-score' : 'blank-score'}">
            ${hasScore ? `${s.a} : ${s.b}` : `<span class="score-colon">:</span>`}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="card group-card ${isCompact6 ? 'compact-6' : 'compact-3'}" data-node="block-${escapeHtml(blockLabel)}">
      <div class="card-header">
        <span class="card-title">${escapeHtml(blockLabel)} ${roundLabel}</span>
        <span class="card-meta">${escapeHtml(metaText)}</span>
      </div>
      <div class="group-rows">
        ${rowsHtml}
      </div>
    </div>
  `;
}

function renderKnockoutCard(matchId, nodeName, accent) {
  const m = data.matches.find((x) => x.id === matchId);
  if (!m) return '';
  const shortTitle = m.title.replace(/\s*\(BO3・\d+分\)/, '');
  const metaText = `場地 ${m.court} · ${formatTimeRange(data.startTime, m.startOffsetMin, m.durationMin)}`;

  const renderSide = (ref) => `
    <div class="ko-side">
      <div class="ko-side-label">${escapeHtml(ref.label)}</div>
      <div class="ko-sets-box"></div>
    </div>
  `;

  const gamesHtml = [0, 1, 2]
    .map((idx) => {
      const s = m.scores?.[idx];
      const hasVal = s && typeof s.a === 'number' && typeof s.b === 'number';
      return `
        <div class="game-box ${hasVal ? 'has-val' : ''}">
          <div class="game-label">G${idx + 1}</div>
          <div class="game-score">${hasVal ? `${s.a}-${s.b}` : '&nbsp;'}</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="card ko-card ${accent === 'final' ? 'final-card' : ''}" data-node="${nodeName}">
      <div class="ko-header">
        <div class="ko-title-wrap">
          ${accent === 'final' ? `<span class="icon-amber">${TROPHY_SVG}</span>` : ''}
          <span class="ko-title">${escapeHtml(shortTitle)}</span>
        </div>
        <span class="card-meta">${escapeHtml(metaText)}</span>
      </div>
      <div class="ko-sides">
        ${renderSide(m.sideA)}
        ${renderSide(m.sideB)}
      </div>
      <div class="games-grid">
        ${gamesHtml}
      </div>
    </div>
  `;
}

function buildHtml(division) {
  const isO = division === 'O';
  const blocks = isO ? ['O1', 'O2', 'O3'] : ['S1', 'S2'];
  const sf1Id = isO ? 'O-SF1' : 'S-SF1';
  const sf2Id = isO ? 'O-SF2' : 'S-SF2';
  const finalId = isO ? 'O-FINAL' : 'S-FINAL';

  const subtitle = isO
    ? 'O1 / O2 / O3 各取第 1 ＋ 剩餘 6 組擇優取 1 → 四強賽 → 冠亞軍賽'
    : 'S1 / S2 四隊循環各取前 2 跨組對戰 → 四強賽 → 冠亞軍賽';

  const footerRule = isO
    ? '晉級與配對規則：O1 / O2 / O3 各組第 1 直接晉級，剩餘 6 組擇優取 1 外卡；四強採同組迴避（雙晉級組第 1 vs 他組積分較低者、外卡 vs 他組積分較高者）'
    : '晉級與名次判定：S1 / S2 四隊循環各取前 2 名跨組進入四強（S1 #1 vs S2 #2、S2 #1 vs S1 #2；同分依序比對戰勝負 → 局差 → 分差 → 5 分制加賽）';

  const badgeBg = isO ? '#e0f2fe' : '#d1fae5';
  const badgeBorder = isO ? '#bae6fd' : '#a7f3d0';
  const badgeText = isO ? '#075985' : '#065f46';
  const endClock = fmtClock(parseStartMin(data.startTime) + 170);

  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(exportTitle)} - ${division}組賽程圖</title>
<style>
  @page {
    size: 297mm 210mm;
    margin: 0;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0;
    padding: 0;
    width: 297mm;
    height: 210mm;
    background: #ffffff;
    color: #0f172a;
    font-family: "PingFang TC", "Hiragino Sans CNS", "Noto Sans TC", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, sans-serif;
    overflow: hidden;
  }
  .page {
    width: 297mm;
    height: 210mm;
    background: #ffffff;
    padding: 10mm 12mm 8.5mm 12mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Header */
  .header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-bottom: 4mm;
    border-bottom: 1.5px solid #e2e8f0;
  }
  .header-left {
    display: flex;
    flex-direction: column;
    gap: 1.8mm;
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: 3mm;
  }
  .div-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1.2mm 3.4mm;
    border-radius: 2.4mm;
    background: ${badgeBg};
    border: 1px solid ${badgeBorder};
    color: ${badgeText};
    font-size: 13pt;
    font-weight: 900;
    letter-spacing: 0.04em;
    line-height: 1.1;
  }
  .main-title {
    margin: 0;
    font-size: 16.5pt;
    font-weight: 900;
    letter-spacing: 0.01em;
    color: #0f172a;
    line-height: 1.15;
  }
  .subtitle {
    margin: 0;
    font-size: 10.2pt;
    font-weight: 700;
    color: #475569;
  }
  .header-right {
    text-align: right;
    display: flex;
    flex-direction: column;
    gap: 1.2mm;
  }
  .event-date {
    font-size: 10.5pt;
    font-weight: 800;
    color: #1e293b;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .event-meta {
    font-size: 8.8pt;
    font-weight: 600;
    color: #64748b;
  }

  /* Bracket Stage */
  .bracket-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 4mm 0 3mm 0;
  }
  .bracket-grid {
    position: relative;
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: 1.16fr 1.04fr 0.96fr 0.72fr;
    column-gap: 9mm;
    align-items: stretch;
  }
  .connector-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 1;
  }
  .col {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
  }
  .col-heading {
    height: 6mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2mm;
    margin-bottom: 2.5mm;
    flex-shrink: 0;
  }
  .col-title {
    margin: 0;
    font-size: 9.2pt;
    font-weight: 800;
    letter-spacing: 0.03em;
    color: #475569;
    white-space: nowrap;
  }
  .col-subnote {
    font-size: 7.8pt;
    font-weight: 700;
    color: #64748b;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    border-radius: 1.4mm;
    padding: 0.4mm 1.6mm;
    white-space: nowrap;
  }
  .col-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .col-body.groups-o {
    gap: 4.5mm;
  }
  .col-body.groups-s {
    gap: 4.5mm;
  }
  .col-body.semis {
    gap: 10mm;
  }

  /* Cards */
  .card {
    background: #ffffff;
    border: 1.3px solid #cbd5e1;
    border-radius: 3.4mm;
    overflow: hidden;
  }
  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2mm;
    padding: 2mm 3.4mm;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
  }
  .compact-6 .card-header {
    padding: 1.6mm 3.2mm;
  }
  .card-title {
    font-size: 10pt;
    font-weight: 800;
    color: #0f172a;
    white-space: nowrap;
  }
  .compact-6 .card-title {
    font-size: 9.5pt;
  }
  .card-meta {
    font-size: 8pt;
    font-weight: 600;
    color: #64748b;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    white-space: nowrap;
  }

  /* Group Match Rows */
  .group-rows {
    display: flex;
    flex-direction: column;
  }
  .group-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2mm;
    padding: 2.5mm 3.4mm;
    border-bottom: 1px solid #f1f5f9;
  }
  .compact-6 .group-row {
    padding: 1.45mm 3.2mm;
  }
  .group-row:last-child {
    border-bottom: none;
  }
  .group-matchup {
    display: flex;
    align-items: center;
    gap: 1.8mm;
    min-width: 0;
    flex: 1;
  }
  .team-token {
    display: inline-flex;
    align-items: center;
    gap: 1.2mm;
    min-width: 0;
  }
  .slot-pill {
    font-size: 9pt;
    font-weight: 800;
    color: #1e293b;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    border-radius: 1.5mm;
    padding: 0.4mm 1.8mm;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    white-space: nowrap;
  }
  .compact-6 .slot-pill {
    font-size: 8.5pt;
    padding: 0.3mm 1.6mm;
  }
  .row-court-tag {
    font-size: 7.5pt;
    font-weight: 700;
    color: #64748b;
    margin-left: 1mm;
    white-space: nowrap;
  }
  .team-name {
    font-size: 8.8pt;
    font-weight: 700;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .vs-sep {
    font-size: 8.2pt;
    font-weight: 700;
    color: #94a3b8;
  }
  .group-score {
    width: 18mm;
    height: 6.2mm;
    border-radius: 1.6mm;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 9pt;
    font-weight: 800;
    color: #0f172a;
    flex-shrink: 0;
  }
  .compact-6 .group-score {
    height: 5.4mm;
    width: 17mm;
  }
  .score-colon {
    color: #cbd5e1;
    font-weight: 700;
  }

  /* Knockout Cards */
  .ko-card {
    padding: 3.4mm 3.6mm 3.6mm 3.6mm;
  }
  .final-card {
    border: 1.6px solid #f59e0b;
    background: #ffffff;
  }
  .ko-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2mm;
    margin-bottom: 3mm;
  }
  .ko-title-wrap {
    display: flex;
    align-items: center;
    gap: 1.5mm;
    min-width: 0;
  }
  .icon-amber {
    display: inline-flex;
    width: 4.2mm;
    height: 4.2mm;
    color: #d97706;
    flex-shrink: 0;
  }
  .icon-amber svg {
    width: 100%;
    height: 100%;
  }
  .ko-title {
    font-size: 10.5pt;
    font-weight: 900;
    color: #0f172a;
    white-space: nowrap;
  }
  .ko-sides {
    display: flex;
    flex-direction: column;
    gap: 2.2mm;
  }
  .ko-side {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2mm;
    padding: 2.3mm 2.8mm;
    border-radius: 2.4mm;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    min-height: 11mm;
  }
  .ko-side-label {
    font-size: 10pt;
    font-weight: 800;
    color: #1e293b;
    line-height: 1.25;
  }
  .ko-sets-box {
    width: 8.5mm;
    height: 8.5mm;
    border-radius: 2mm;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    flex-shrink: 0;
  }
  .games-grid {
    margin-top: 2.8mm;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.8mm;
  }
  .game-box {
    border-radius: 2mm;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    padding: 1.3mm 1.5mm;
    text-align: center;
  }
  .game-label {
    font-size: 7.5pt;
    font-weight: 700;
    color: #64748b;
  }
  .game-score {
    margin-top: 0.6mm;
    height: 4.2mm;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 8.5pt;
    font-weight: 800;
    color: #0f172a;
    border-bottom: 1px dashed #cbd5e1;
  }
  .game-box.has-val .game-score {
    border-bottom: none;
  }

  /* Podium */
  .podium-stack {
    display: flex;
    flex-direction: column;
    gap: 4.5mm;
  }
  .podium-card {
    border-radius: 3.4mm;
    padding: 4.5mm 3.5mm 5mm 3.5mm;
    text-align: center;
    background: #ffffff;
  }
  .podium-champ {
    border: 1.6px solid #f59e0b;
    background: #fffbeb;
  }
  .podium-runner {
    border: 1.3px solid #cbd5e1;
    background: #ffffff;
  }
  .podium-icon {
    width: 7mm;
    height: 7mm;
    margin: 0 auto 1.8mm auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .podium-champ .podium-icon {
    color: #d97706;
  }
  .podium-runner .podium-icon {
    color: #64748b;
  }
  .podium-icon svg {
    width: 100%;
    height: 100%;
  }
  .podium-label {
    font-size: 9.5pt;
    font-weight: 800;
    white-space: nowrap;
  }
  .podium-champ .podium-label {
    color: #b45309;
  }
  .podium-runner .podium-label {
    color: #475569;
  }
  .podium-write-line {
    margin: 5.5mm auto 0 auto;
    width: 82%;
    border-bottom: 1.3px solid #94a3b8;
    height: 4mm;
  }
  .podium-champ .podium-write-line {
    border-bottom-color: #d97706;
  }

  /* Footer */
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4mm;
    padding-top: 2.8mm;
    border-top: 1px solid #e2e8f0;
    font-size: 8pt;
    font-weight: 600;
    color: #64748b;
  }
  .footer-right {
    white-space: nowrap;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: #64748b;
  }
</style>
</head>
<body>
  <div class="page">
    <header class="header">
      <div class="header-left">
        <div class="title-row">
          <span class="div-badge">${division} 組</span>
          <h1 class="main-title">${escapeHtml(exportTitle)}・${division} 組賽程圖</h1>
        </div>
        <p class="subtitle">${escapeHtml(subtitle)}</p>
      </div>
      <div class="header-right">
        <div class="event-date">${escapeHtml(data.date)} · ${escapeHtml(data.startTime)}–${endClock}</div>
        <div class="event-meta">比賽場地：A / B / D · 全程 15 分制（170 分鐘＋頒獎）</div>
      </div>
    </header>

    <main class="bracket-wrap">
      <div class="bracket-grid" id="bracket-grid">
        <svg class="connector-svg" id="connector-svg"></svg>

        <!-- Column 1: Group Stage -->
        <div class="col">
          <div class="col-heading">
            <h2 class="col-title">STEP 1 · 小組積分賽（15分）</h2>
          </div>
          <div class="col-body ${isO ? 'groups-o' : 'groups-s'}">
            ${blocks.map((b) => renderGroupCard(b, !isO)).join('')}
          </div>
        </div>

        <!-- Column 2: Semifinals -->
        <div class="col">
          <div class="col-heading">
            <h2 class="col-title">STEP 2 · 四強賽 BO3（15分）</h2>
            ${isO ? `<span class="col-subnote">同組迴避</span>` : ''}
          </div>
          <div class="col-body semis">
            ${renderKnockoutCard(sf1Id, 'sf1', 'semi')}
            ${renderKnockoutCard(sf2Id, 'sf2', 'semi')}
          </div>
        </div>

        <!-- Column 3: Final -->
        <div class="col">
          <div class="col-heading">
            <h2 class="col-title">STEP 3 · 冠亞軍賽 BO3（15分）</h2>
          </div>
          <div class="col-body">
            ${renderKnockoutCard(finalId, 'final', 'final')}
          </div>
        </div>

        <!-- Column 4: Podium -->
        <div class="col">
          <div class="col-heading">
            <h2 class="col-title">最終名次</h2>
          </div>
          <div class="col-body">
            <div class="podium-stack" data-node="podium">
              <div class="podium-card podium-champ">
                <div class="podium-icon">${TROPHY_SVG}</div>
                <div class="podium-label">${division}組 冠軍</div>
                <div class="podium-write-line"></div>
              </div>
              <div class="podium-card podium-runner">
                <div class="podium-icon">${AWARD_SVG}</div>
                <div class="podium-label">${division}組 亞軍</div>
                <div class="podium-write-line"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <footer class="footer">
      <div>${escapeHtml(footerRule)}</div>
      <div class="footer-right">OSCAR x HAIX Badminton 2026</div>
    </footer>
  </div>

  <script>
    (function drawConnectors() {
      const grid = document.getElementById('bracket-grid');
      const svg = document.getElementById('connector-svg');
      if (!grid || !svg) return;

      const cRect = grid.getBoundingClientRect();
      const rel = (sel) => {
        const el = grid.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          left: Math.round(r.left - cRect.left),
          right: Math.round(r.right - cRect.left),
          midY: Math.round(r.top - cRect.top + r.height / 2),
        };
      };

      const blocks = ${JSON.stringify(blocks)}.map((b) => rel('[data-node="block-' + b + '"]')).filter(Boolean);
      const sf1 = rel('[data-node="sf1"]');
      const sf2 = rel('[data-node="sf2"]');
      const fin = rel('[data-node="final"]');
      const pod = rel('[data-node="podium"]');

      const lineStroke = '#94a3b8';
      const accentStroke = '#f59e0b';
      const dotFill = '#64748b';
      const accentDotFill = '#d97706';

      const paths = [];
      const dots = [];

      if (blocks.length > 0 && sf1 && sf2) {
        const startX = blocks[0].right;
        const endX = sf1.left;
        const midX = Math.round((startX + endX) / 2);
        const allYs = [...blocks.map((b) => b.midY), sf1.midY, sf2.midY];
        const minY = Math.min(...allYs);
        const maxY = Math.max(...allYs);

        for (const b of blocks) {
          paths.push({ d: 'M ' + startX + ' ' + b.midY + ' H ' + midX });
          dots.push({ x: startX, y: b.midY });
        }
        paths.push({ d: 'M ' + midX + ' ' + minY + ' V ' + maxY });
        paths.push({ d: 'M ' + midX + ' ' + sf1.midY + ' H ' + endX });
        paths.push({ d: 'M ' + midX + ' ' + sf2.midY + ' H ' + endX });
        dots.push({ x: endX, y: sf1.midY });
        dots.push({ x: endX, y: sf2.midY });
      }

      if (sf1 && sf2 && fin) {
        const startX = sf1.right;
        const endX = fin.left;
        const midX = Math.round((startX + endX) / 2);
        const minY = Math.min(sf1.midY, sf2.midY, fin.midY);
        const maxY = Math.max(sf1.midY, sf2.midY, fin.midY);

        paths.push({ d: 'M ' + startX + ' ' + sf1.midY + ' H ' + midX });
        paths.push({ d: 'M ' + startX + ' ' + sf2.midY + ' H ' + midX });
        paths.push({ d: 'M ' + midX + ' ' + minY + ' V ' + maxY });
        paths.push({ d: 'M ' + midX + ' ' + fin.midY + ' H ' + endX });
        dots.push({ x: startX, y: sf1.midY });
        dots.push({ x: startX, y: sf2.midY });
        dots.push({ x: endX, y: fin.midY });
      }

      if (fin && pod) {
        const startX = fin.right;
        const endX = pod.left;
        const midX = Math.round((startX + endX) / 2);
        paths.push({
          d: 'M ' + startX + ' ' + fin.midY + ' H ' + midX + ' V ' + pod.midY + ' H ' + endX,
          accent: true,
        });
        dots.push({ x: startX, y: fin.midY, accent: true });
        dots.push({ x: endX, y: pod.midY, accent: true });
      }

      const w = Math.round(cRect.width);
      const h = Math.round(cRect.height);
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));

      const NS = 'http://www.w3.org/2000/svg';
      for (const p of paths) {
        const el = document.createElementNS(NS, 'path');
        el.setAttribute('d', p.d);
        el.setAttribute('fill', 'none');
        el.setAttribute('stroke', p.accent ? accentStroke : lineStroke);
        el.setAttribute('stroke-width', p.accent ? '2.4' : '1.9');
        el.setAttribute('stroke-linecap', 'round');
        el.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(el);
      }
      for (const pt of dots) {
        const el = document.createElementNS(NS, 'circle');
        el.setAttribute('cx', String(pt.x));
        el.setAttribute('cy', String(pt.y));
        el.setAttribute('r', '3.2');
        el.setAttribute('fill', pt.accent ? accentDotFill : dotFill);
        svg.appendChild(el);
      }
    })();
  </script>
</body>
</html>`;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oscar-bracket-export-'));
  const chromeBin = findChromeBinary();

  try {
    for (const division of ['O', 'S']) {
      const htmlPath = path.join(tmpDir, `bracket-${division}.html`);
      fs.writeFileSync(htmlPath, buildHtml(division), 'utf8');
      const fileUrl = pathToFileURL(htmlPath).href;

      const pdfOut = path.join(OUT_DIR, `${division}組賽程圖_A4橫向.pdf`);
      const pngOut = path.join(OUT_DIR, `${division}組賽程圖_A4橫向.png`);
      const profilePdf = path.join(tmpDir, `profile-${division}-pdf`);
      const profilePng = path.join(tmpDir, `profile-${division}-png`);

      execFileSync(
        chromeBin,
        [
          '--headless=new',
          '--disable-gpu',
          `--user-data-dir=${profilePdf}`,
          '--no-pdf-header-footer',
          `--print-to-pdf=${pdfOut}`,
          fileUrl,
        ],
        { stdio: 'pipe' }
      );

      execFileSync(
        chromeBin,
        [
          '--headless=new',
          '--disable-gpu',
          `--user-data-dir=${profilePng}`,
          '--window-size=1123,794',
          '--force-device-scale-factor=3',
          '--hide-scrollbars',
          `--screenshot=${pngOut}`,
          fileUrl,
        ],
        { stdio: 'pipe' }
      );

      console.log(`Exported ${division}組 -> ${path.relative(ROOT_DIR, pdfOut)} & ${path.relative(ROOT_DIR, pngOut)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
