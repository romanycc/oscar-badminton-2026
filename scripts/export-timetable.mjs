#!/usr/bin/env node
/**
 * Export white-background A4 (210mm x 297mm) Master Timetable (PDF + PNG)
 * covering all courts (A / B / D) across O-group and S-group (0–170 min + 頒獎).
 *
 * Usage:
 *   npm run export:timetable
 *   node scripts/export-timetable.mjs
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
const matchById = new Map(data.matches.map((m) => [m.id, m]));

const exportTitle = data.title.includes('HAIX')
  ? data.title
  : data.title.replace(/OSCAR/i, 'OSCAR x HAIX');

const COURTS = ['A', 'B', 'D'];

const KNOCKOUT_BLOCK_SLOTS = {
  T09: [
    { matchId: 'O-SF1', gameIdx: 0 },
    { matchId: 'O-SF2', gameIdx: 0 },
  ],
  T10: [
    { matchId: 'O-SF1', gameIdx: 1 },
    { matchId: 'O-SF2', gameIdx: 1 },
  ],
  T11: [
    { matchId: 'O-SF1', gameIdx: 2 },
    { matchId: 'O-SF2', gameIdx: 2 },
  ],
  T12: [
    { matchId: 'S-SF1', gameIdx: 0 },
    { matchId: 'S-SF2', gameIdx: 0 },
  ],
  T13: [
    { matchId: 'O-FINAL', gameIdx: 0 },
    { matchId: 'S-SF1', gameIdx: 1 },
    { matchId: 'S-SF2', gameIdx: 1 },
  ],
  T14: [
    { matchId: 'O-FINAL', gameIdx: 1 },
    { matchId: 'S-SF1', gameIdx: 2 },
    { matchId: 'S-SF2', gameIdx: 2 },
  ],
  T15: [{ matchId: 'O-FINAL', gameIdx: 2 }],
  T16: [{ matchId: 'S-FINAL', gameIdx: 0 }],
  T17: [{ matchId: 'S-FINAL', gameIdx: 1 }],
  T18: [{ matchId: 'S-FINAL', gameIdx: 2 }],
};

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

function getSlotTeamName(slotId) {
  const tid = data.slotAssignments?.[slotId];
  if (!tid) return null;
  return teamById.get(tid)?.name ?? null;
}

function renderCellContent(block, court) {
  const koSlots = KNOCKOUT_BLOCK_SLOTS[block.id];
  if (koSlots) {
    const hits = koSlots
      .map((slot) => ({ slot, match: matchById.get(slot.matchId) }))
      .filter((x) => x.match && x.match.court === court);

    if (hits.length > 0) {
      return hits
        .map(({ slot, match }) => {
          const isO = match.division === 'O';
          const isFinal = match.stage === 'final';
          const shortTitle = match.title.replace(/\s*\(BO3・\d+分\)/, '');
          const gLabel = `G${slot.gameIdx + 1}${slot.gameIdx === 2 ? ' (if necessary)' : ''}`;
          const divClass = isFinal ? 'cell-final' : isO ? 'cell-o' : 'cell-s';
          return `
            <div class="match-chip ${divClass}">
              <div class="chip-top">
                <span class="chip-tag ${isO ? 'tag-o' : 'tag-s'}">${match.division}</span>
                <span class="chip-title">${escapeHtml(shortTitle)}</span>
              </div>
              <div class="chip-sub">${escapeHtml(gLabel)}</div>
            </div>
          `;
        })
        .join('');
    }
  }

  // Group stage matches
  const groupMatches = data.matches
    .filter(
      (m) => m.stage === 'group' && m.blockId === block.id && m.court === court
    )
    .sort((a, b) => a.startOffsetMin - b.startOffsetMin);

  if (groupMatches.length > 0) {
    return groupMatches
      .map((m) => {
        const isO = m.division === 'O';
        const slotA = m.sideA.slotId || m.sideA.label;
        const slotB = m.sideB.slotId || m.sideB.label;
        const nameA = m.sideA.slotId ? getSlotTeamName(m.sideA.slotId) : null;
        const nameB = m.sideB.slotId ? getSlotTeamName(m.sideB.slotId) : null;
        const shortA = slotA.replace(`${m.groupLabel}-`, '');
        const shortB = slotB.replace(`${m.groupLabel}-`, '');
        const hasNames = Boolean(nameA || nameB);

        return `
          <div class="match-chip ${isO ? 'cell-o' : 'cell-s'}">
            <div class="chip-top">
              <span class="chip-tag ${isO ? 'tag-o' : 'tag-s'}">${escapeHtml(m.groupLabel)}</span>
              <span class="chip-matchup">${escapeHtml(shortA)} <span class="vs">vs</span> ${escapeHtml(shortB)}</span>
            </div>
            ${
              hasNames
                ? `<div class="chip-names">${escapeHtml(nameA ?? slotA)} vs ${escapeHtml(nameB ?? slotB)}</div>`
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  // Court-specific break note
  const note = block.courtNotes?.[court];
  if (note) {
    return `<div class="court-break">${escapeHtml(note)}</div>`;
  }

  return `<div class="cell-empty">—</div>`;
}

function buildHtml() {
  const endClock = fmtClock(parseStartMin(data.startTime) + 170);

  const rowsHtml = data.timetableBlocks
    .map((block) => {
      const isAward = block.isBreak && block.durationMin === 0;
      const clockText =
        block.durationMin > 0
          ? formatTimeRange(data.startTime, block.startOffsetMin, block.durationMin)
          : formatClockOnly(data.startTime, block.startOffsetMin);
      const offsetText =
        block.durationMin > 0
          ? `${block.startOffsetMin}–${block.startOffsetMin + block.durationMin} min`
          : `${block.startOffsetMin}+ min`;

      if (block.isBreak) {
        return `
          <tr class="${isAward ? 'award-row' : 'break-row'}">
            <td class="time-cell">
              <div class="clock-text">${escapeHtml(clockText)}</div>
              <div class="offset-text">${escapeHtml(offsetText)}</div>
            </td>
            <td colspan="3" class="span-cell">
              <span class="span-badge ${isAward ? 'span-award' : 'span-break'}">
                ${escapeHtml(block.label)}
              </span>
            </td>
          </tr>
        `;
      }

      return `
        <tr>
          <td class="time-cell">
            <div class="clock-text">${escapeHtml(clockText)}</div>
            <div class="offset-text">${escapeHtml(offsetText)}</div>
          </td>
          ${COURTS.map((c) => `<td class="court-cell">${renderCellContent(block, c)}</td>`).join('')}
        </tr>
      `;
    })
    .join('');

  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(exportTitle)} - 時間總表</title>
<style>
  @page {
    size: 210mm 297mm;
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
    width: 210mm;
    height: 297mm;
    background: #ffffff;
    color: #0f172a;
    font-family: "PingFang TC", "Hiragino Sans CNS", "Noto Sans TC", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, sans-serif;
    overflow: hidden;
  }
  .page {
    width: 210mm;
    height: 297mm;
    background: #ffffff;
    padding: 9mm 10mm 8mm 10mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Header */
  .header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-bottom: 3.5mm;
    border-bottom: 1.5px solid #cbd5e1;
  }
  .title-wrap {
    display: flex;
    flex-direction: column;
    gap: 1.2mm;
  }
  .title-top {
    display: flex;
    align-items: center;
    gap: 2.2mm;
  }
  .main-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.9mm 2.6mm;
    border-radius: 1.8mm;
    background: #0f172a;
    color: #ffffff;
    font-size: 9pt;
    font-weight: 800;
    letter-spacing: 0.04em;
  }
  .main-title {
    margin: 0;
    font-size: 14.5pt;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.15;
  }
  .subtitle {
    margin: 0;
    font-size: 8.8pt;
    font-weight: 600;
    color: #475569;
  }
  .header-right {
    text-align: right;
    display: flex;
    flex-direction: column;
    gap: 1mm;
  }
  .event-date {
    font-size: 9.5pt;
    font-weight: 800;
    color: #0f172a;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .event-meta {
    font-size: 8pt;
    font-weight: 600;
    color: #64748b;
  }

  /* Format summary strip */
  .rules-strip {
    margin-top: 2.8mm;
    margin-bottom: 2.8mm;
    display: grid;
    grid-template-columns: 1fr 1.15fr;
    gap: 2.4mm;
  }
  .rule-box {
    border: 1px solid #e2e8f0;
    border-radius: 2.2mm;
    background: #f8fafc;
    padding: 1.8mm 2.8mm;
    font-size: 7.6pt;
    line-height: 1.45;
    color: #334155;
  }
  .rule-box strong {
    color: #0f172a;
    font-weight: 800;
  }

  /* Table */
  .table-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  table {
    width: 100%;
    height: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    border: 1.2px solid #cbd5e1;
  }
  thead th {
    background: #f1f5f9;
    border-bottom: 1.4px solid #cbd5e1;
    border-right: 1px solid #cbd5e1;
    padding: 2mm 2.5mm;
    font-size: 9pt;
    font-weight: 900;
    color: #0f172a;
    text-align: center;
  }
  thead th:first-child {
    width: 34mm;
    text-align: left;
    padding-left: 3mm;
  }
  thead th:last-child {
    border-right: none;
  }
  tbody tr {
    border-bottom: 1px solid #e2e8f0;
  }
  tbody tr:last-child {
    border-bottom: none;
  }
  td {
    border-right: 1px solid #e2e8f0;
    padding: 1.3mm 2mm;
    vertical-align: middle;
  }
  td:last-child {
    border-right: none;
  }

  .time-cell {
    background: #f8fafc;
    padding-left: 3mm;
  }
  .clock-text {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 8.6pt;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.2;
  }
  .offset-text {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 7.2pt;
    font-weight: 600;
    color: #64748b;
    margin-top: 0.3mm;
  }

  .court-cell {
    text-align: center;
  }
  .match-chip {
    border-radius: 1.8mm;
    padding: 1.1mm 2mm;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4mm;
  }
  .cell-o {
    border-color: #bae6fd;
    background: #f0f9ff;
  }
  .cell-s {
    border-color: #a7f3d0;
    background: #ecfdf5;
  }
  .cell-final {
    border-color: #fcd34d;
    background: #fffbeb;
  }
  .chip-top {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 1.4mm;
  }
  .chip-tag {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.2mm 1.5mm;
    border-radius: 1.2mm;
    font-size: 7.4pt;
    font-weight: 900;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .tag-o {
    background: #0284c7;
    color: #ffffff;
  }
  .tag-s {
    background: #059669;
    color: #ffffff;
  }
  .chip-matchup {
    font-size: 8.8pt;
    font-weight: 900;
    color: #0f172a;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .chip-matchup .vs {
    font-size: 7.5pt;
    font-weight: 700;
    color: #64748b;
    margin: 0 0.4mm;
  }
  .chip-title {
    font-size: 8.3pt;
    font-weight: 900;
    color: #0f172a;
  }
  .chip-sub {
    font-size: 7.1pt;
    font-weight: 700;
    color: #475569;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .chip-names {
    font-size: 7pt;
    font-weight: 600;
    color: #334155;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }

  .court-break {
    border-radius: 1.6mm;
    border: 1px dashed #cbd5e1;
    background: #f8fafc;
    padding: 1.3mm 2mm;
    font-size: 7.8pt;
    font-weight: 700;
    color: #64748b;
  }
  .cell-empty {
    font-size: 8.5pt;
    color: #cbd5e1;
  }

  .break-row td {
    background: #f8fafc;
  }
  .award-row td {
    background: #fffbeb;
  }
  .span-cell {
    text-align: center;
  }
  .span-badge {
    display: inline-block;
    font-size: 8.8pt;
    font-weight: 800;
    letter-spacing: 0.04em;
  }
  .span-break {
    color: #475569;
  }
  .span-award {
    color: #b45309;
  }

  /* Footer */
  .footer {
    margin-top: 2.5mm;
    padding-top: 2mm;
    border-top: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 7.6pt;
    font-weight: 600;
    color: #64748b;
  }
  .legend {
    display: inline-flex;
    align-items: center;
    gap: 3mm;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 1.2mm;
  }
  .dot {
    width: 2.4mm;
    height: 2.4mm;
    border-radius: 0.7mm;
    display: inline-block;
  }
  .dot-o { background: #0284c7; }
  .dot-s { background: #059669; }
  .dot-f { background: #f59e0b; }
</style>
</head>
<body>
  <div class="page">
    <header class="header">
      <div class="title-wrap">
        <div class="title-top">
          <span class="main-badge">時間總表</span>
          <h1 class="main-title">${escapeHtml(exportTitle)}</h1>
        </div>
        <p class="subtitle">O 組（O1/O2/O3）・S 組（S1/S2）跨場地完整賽程表</p>
      </div>
      <div class="header-right">
        <div class="event-date">${escapeHtml(data.date)} · ${escapeHtml(data.startTime)}–${endClock}</div>
        <div class="event-meta">總長 170 分鐘＋頒獎 · 場地 A / B / D</div>
      </div>
    </header>

    <section class="rules-strip">
      <div class="rule-box">
        <div><strong>積分賽：</strong>單局 15 分制（10 分鐘／場）</div>
        <div><strong>四強／冠軍賽：</strong>三戰兩勝 BO3・15 分制（30 分鐘）</div>
      </div>
      <div class="rule-box">
        <div><strong>O 組晉級：</strong>O1/O2/O3 各取第 1 ＋ 剩餘 6 組取 1；四強同組迴避</div>
        <div><strong>S 組晉級：</strong>S1/S2 各取前 2 名；四強跨組第 1 vs 第 2</div>
      </div>
    </section>

    <main class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>時間 / 時段</th>
            <th>場地 A</th>
            <th>場地 B</th>
            <th>場地 D</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </main>

    <footer class="footer">
      <div class="legend">
        <span class="legend-item"><span class="dot dot-o"></span>O 組賽程</span>
        <span class="legend-item"><span class="dot dot-s"></span>S 組賽程</span>
        <span class="legend-item"><span class="dot dot-f"></span>冠亞軍賽（BO3）</span>
      </div>
      <div>OSCAR x HAIX Badminton 2026</div>
    </footer>
  </div>
</body>
</html>`;
}

function formatClockOnly(startTime, offsetMin) {
  return fmtClock(parseStartMin(startTime) + offsetMin);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oscar-timetable-export-'));
  const chromeBin = findChromeBinary();

  try {
    const htmlPath = path.join(tmpDir, 'timetable.html');
    fs.writeFileSync(htmlPath, buildHtml(), 'utf8');
    const fileUrl = pathToFileURL(htmlPath).href;

    const pdfOut = path.join(OUT_DIR, '時間總表_A4.pdf');
    const pngOut = path.join(OUT_DIR, '時間總表_A4.png');
    const profilePdf = path.join(tmpDir, 'profile-pdf');
    const profilePng = path.join(tmpDir, 'profile-png');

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
        '--window-size=794,1123',
        '--force-device-scale-factor=3',
        '--hide-scrollbars',
        `--screenshot=${pngOut}`,
        fileUrl,
      ],
      { stdio: 'pipe' }
    );

    console.log(
      `Exported 時間總表 -> ${path.relative(ROOT_DIR, pdfOut)} & ${path.relative(ROOT_DIR, pngOut)}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
