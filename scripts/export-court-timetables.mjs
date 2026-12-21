#!/usr/bin/env node
/**
 * Export white-background Portrait A4 (210mm x 297mm) per-court schedules (PDF + PNG)
 * for Court A, Court B, and Court D.
 * Each sheet includes:
 *   - Top: Complete chronological schedule for that court with generous hand-writeable score boxes
 *   - Bottom-left: Compact rules summary & notes area
 *   - Bottom-right: Pre-filled O-group (9 teams) & S-group (8 teams) draw-code lookup table
 *     for writing each team's drawn group/slot code on site.
 *
 * Usage:
 *   npm run export:courts
 *   node scripts/export-court-timetables.mjs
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

// Official pre-filled roster for on-site draw code entry
const ROSTER_O = [
  '詹祥豪/方騏為',
  '郭俊頤/尤茂為',
  '呂彥鋒/戴宏宇',
  '許哲葦/王崇瑋',
  '邱振源/林丰筑',
  '劉力瑋/李孟澤',
  '吳尚璇/陳昕妤',
  '林念慈/張匯育',
  '毛宥鈞/洪軾凱',
];

const ROSTER_S = [
  '林穎志/賴均',
  '林李奕/董承恩',
  '洪日昇/王郁欣',
  '張勝迪/楊佳誠',
  '吳俊峯/顏羽君',
  '陳俞安/廖翊翔',
  '王一先/楊淳嵋',
  '劉冠言/林淑娟',
];

function findChromeBinary() {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    '找不到 Google Chrome / Chromium，請設定 CHROME_PATH 環境變數後再執行。'
  );
}

const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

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

function buildCourtTimeline(court) {
  const courtMatches = data.matches
    .filter((m) => m.court === court && m.stage !== 'third_place')
    .sort((a, b) => a.startOffsetMin - b.startOffsetMin);

  const items = [];

  for (const m of courtMatches) {
    items.push({
      kind: 'match',
      startOffsetMin: m.startOffsetMin,
      durationMin: m.durationMin,
      match: m,
    });
  }

  for (const block of data.timetableBlocks) {
    if (block.isBreak) {
      items.push({
        kind: block.durationMin === 0 ? 'award' : 'break',
        startOffsetMin: block.startOffsetMin,
        durationMin: block.durationMin,
        label: block.label,
      });
    } else if (block.courtNotes?.[court]) {
      items.push({
        kind: 'break',
        startOffsetMin: block.startOffsetMin,
        durationMin: block.durationMin,
        label: block.courtNotes[court],
      });
    }
  }

  if (court === 'D') {
    items.push({
      kind: 'idle',
      startOffsetMin: 75,
      durationMin: 30,
      label: '空場備用（此時 O 組四強於場地 A / B 進行）',
    });
  }

  return items.sort((a, b) => a.startOffsetMin - b.startOffsetMin);
}

function renderScheduleRow(item) {
  const clockText =
    item.durationMin > 0
      ? formatTimeRange(data.startTime, item.startOffsetMin, item.durationMin)
      : fmtClock(parseStartMin(data.startTime) + item.startOffsetMin);
  const offsetText =
    item.durationMin > 0
      ? `${item.startOffsetMin}–${item.startOffsetMin + item.durationMin}m`
      : `${item.startOffsetMin}m+`;

  if (item.kind === 'break' || item.kind === 'award' || item.kind === 'idle') {
    const rowClass =
      item.kind === 'award'
        ? 'row-award'
        : item.kind === 'idle'
          ? 'row-idle'
          : 'row-break';
    return `
      <tr class="${rowClass}">
        <td class="col-time">
          <div class="t-clock">${escapeHtml(clockText)}</div>
          <div class="t-offset">${escapeHtml(offsetText)}</div>
        </td>
        <td colspan="3" class="span-banner">${escapeHtml(item.label)}</td>
      </tr>
    `;
  }

  const m = item.match;
  const isO = m.division === 'O';
  const isGroup = m.stage === 'group';
  const isFinal = m.stage === 'final';

  if (isGroup) {
    const slotA = m.sideA.slotId || m.sideA.label;
    const slotB = m.sideB.slotId || m.sideB.label;
    return `
      <tr class="row-group">
        <td class="col-time">
          <div class="t-clock">${escapeHtml(clockText)}</div>
          <div class="t-offset">${escapeHtml(offsetText)}</div>
        </td>
        <td class="col-stage">
          <span class="grp-badge ${isO ? 'badge-o' : 'badge-s'}">${escapeHtml(m.groupLabel)}</span>
          <span class="stage-meta">單局 15 分</span>
        </td>
        <td class="col-matchup">
          <div class="group-matchup">
            <span class="slot-pill">${escapeHtml(slotA)}</span>
            <span class="vs">vs</span>
            <span class="slot-pill">${escapeHtml(slotB)}</span>
          </div>
        </td>
        <td class="col-score">
          <div class="score-box"><span class="colon">:</span></div>
        </td>
      </tr>
    `;
  }

  // Semifinal or Final (BO3 15pt)
  const shortTitle = m.title.replace(/\s*\(BO3・\d+分\)/, '');
  const g1 = formatTimeRange(data.startTime, m.startOffsetMin, m.durationMin === 25 ? 5 : 10);
  const g2Start = m.startOffsetMin + (m.durationMin === 25 ? 5 : 10);
  const g2 = formatTimeRange(data.startTime, g2Start, 10);
  const g3 = formatTimeRange(data.startTime, g2Start + 10, 10);

  return `
    <tr class="row-ko ${isFinal ? 'row-final' : ''}">
      <td class="col-time">
        <div class="t-clock">${escapeHtml(clockText)}</div>
        <div class="t-offset">${escapeHtml(offsetText)}</div>
      </td>
      <td class="col-stage">
        <span class="grp-badge ${isFinal ? 'badge-final' : isO ? 'badge-o' : 'badge-s'}">${escapeHtml(shortTitle)}</span>
        <span class="stage-meta">BO3・15 分制</span>
      </td>
      <td class="col-matchup">
        <div class="ko-matchup-line">
          <span>${escapeHtml(m.sideA.label)}</span>
          <span class="vs">vs</span>
          <span>${escapeHtml(m.sideB.label)}</span>
        </div>
        <div class="ko-games-times">
          G1 ${escapeHtml(g1)} · G2 ${escapeHtml(g2)} · G3 ${escapeHtml(g3)}
        </div>
      </td>
      <td class="col-score">
        <div class="ko-score-grid">
          <div class="ko-g"><span class="ko-g-lbl">G1</span><span class="ko-g-val">:</span></div>
          <div class="ko-g"><span class="ko-g-lbl">G2</span><span class="ko-g-val">:</span></div>
          <div class="ko-g"><span class="ko-g-lbl">G3</span><span class="ko-g-val">:</span></div>
        </div>
      </td>
    </tr>
  `;
}

function renderRosterTable(title, badgeClass, names, codeHint) {
  const rows = names
    .map(
      (name, idx) => `
        <tr>
          <td class="r-idx">${idx + 1}</td>
          <td class="r-name">${escapeHtml(name)}</td>
          <td class="r-code"></td>
        </tr>
      `
    )
    .join('');

  return `
    <div class="roster-card">
      <div class="roster-head">
        <span class="roster-badge ${badgeClass}">${escapeHtml(title)}</span>
        <span class="roster-hint">${escapeHtml(codeHint)}</span>
      </div>
      <table class="roster-table">
        <thead>
          <tr>
            <th class="r-idx-h">#</th>
            <th class="r-name-h">選手姓名</th>
            <th class="r-code-h">組別代號</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

function buildCourtHtml(court) {
  const timeline = buildCourtTimeline(court);
  const groupCount = timeline.filter((i) => i.kind === 'match' && i.match.stage === 'group').length;
  const koCount = timeline.filter((i) => i.kind === 'match' && i.match.stage !== 'group').length;
  const endClock = fmtClock(parseStartMin(data.startTime) + 170);

  const courtSummaries = {
    A: 'S1（6 局）・O1 第 2 場・O 組四強 #1・O 組冠軍賽',
    B: 'S2（6 局）・O1 第 3 場・O 組四強 #2・S 組四強 #1・S 組冠軍賽',
    D: 'O1 第 1 場・O2（3 局）・O3（3 局）・S 組四強 #2',
  };

  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(exportTitle)} - 場地 ${court} 賽程表</title>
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
    padding: 8.5mm 9mm 7.5mm 9mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  /* Header */
  .header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-bottom: 3mm;
    border-bottom: 1.5px solid #cbd5e1;
    flex-shrink: 0;
  }
  .header-left {
    display: flex;
    flex-direction: column;
    gap: 1.1mm;
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: 2.4mm;
  }
  .court-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1mm 3.2mm;
    border-radius: 2mm;
    background: #0f172a;
    color: #ffffff;
    font-size: 11.5pt;
    font-weight: 900;
    letter-spacing: 0.04em;
    line-height: 1.1;
  }
  .main-title {
    margin: 0;
    font-size: 13.8pt;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.15;
  }
  .subtitle {
    margin: 0;
    font-size: 8.5pt;
    font-weight: 700;
    color: #475569;
  }
  .header-right {
    text-align: right;
    display: flex;
    flex-direction: column;
    gap: 0.8mm;
    flex-shrink: 0;
  }
  .event-date {
    font-size: 9.2pt;
    font-weight: 800;
    color: #0f172a;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .event-meta {
    font-size: 7.8pt;
    font-weight: 600;
    color: #64748b;
  }

  /* Main Vertical Stack */
  .content {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 3mm;
    padding: 2.6mm 0 2.2mm 0;
  }

  /* Top: Full-width Court Schedule Table */
  .schedule-section {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.6mm;
    flex-shrink: 0;
  }
  .section-title {
    margin: 0;
    font-size: 9.4pt;
    font-weight: 900;
    color: #0f172a;
    letter-spacing: 0.02em;
  }
  .section-sub {
    font-size: 7.8pt;
    font-weight: 700;
    color: #64748b;
  }
  .sched-table {
    width: 100%;
    flex: 1;
    border-collapse: collapse;
    border: 1.2px solid #cbd5e1;
    table-layout: fixed;
  }
  .sched-table thead th {
    background: #f1f5f9;
    border-bottom: 1.3px solid #cbd5e1;
    border-right: 1px solid #cbd5e1;
    padding: 1.5mm 2.2mm;
    font-size: 8.5pt;
    font-weight: 900;
    color: #0f172a;
    text-align: left;
  }
  .sched-table thead th:last-child {
    border-right: none;
    text-align: center;
  }
  .sched-table tbody tr {
    border-bottom: 1px solid #e2e8f0;
  }
  .sched-table tbody tr:last-child {
    border-bottom: none;
  }
  .sched-table td {
    border-right: 1px solid #e2e8f0;
    padding: 1mm 2.2mm;
    vertical-align: middle;
  }
  .sched-table td:last-child {
    border-right: none;
  }
  .col-time {
    width: 28mm;
    background: #f8fafc;
  }
  .col-stage {
    width: 31mm;
  }
  .col-matchup {
    width: 73mm;
  }
  .col-score {
    width: 60mm;
    text-align: center;
  }
  .t-clock {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 8.6pt;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.15;
  }
  .t-offset {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 7pt;
    font-weight: 600;
    color: #64748b;
    margin-top: 0.3mm;
  }
  .grp-badge {
    display: inline-block;
    padding: 0.4mm 2mm;
    border-radius: 1.4mm;
    font-size: 8.2pt;
    font-weight: 900;
    line-height: 1.15;
    white-space: nowrap;
  }
  .badge-o {
    background: #e0f2fe;
    color: #075985;
    border: 1px solid #bae6fd;
  }
  .badge-s {
    background: #d1fae5;
    color: #065f46;
    border: 1px solid #a7f3d0;
  }
  .badge-final {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fcd34d;
  }
  .stage-meta {
    display: block;
    margin-top: 0.45mm;
    font-size: 7pt;
    font-weight: 700;
    color: #64748b;
  }
  .group-matchup {
    display: flex;
    align-items: center;
    gap: 2mm;
  }
  .slot-pill {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10pt;
    font-weight: 900;
    color: #0f172a;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 1.6mm;
    padding: 0.5mm 2.2mm;
  }
  .vs {
    font-size: 8pt;
    font-weight: 800;
    color: #94a3b8;
    margin: 0 0.5mm;
  }
  .score-box {
    margin: 0 auto;
    width: 48mm;
    height: 6.8mm;
    border: 1.2px solid #94a3b8;
    border-radius: 1.6mm;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .colon {
    font-weight: 900;
    color: #94a3b8;
    font-size: 10.5pt;
  }

  /* Knockout Rows */
  .row-ko td {
    padding-top: 1.15mm;
    padding-bottom: 1.15mm;
  }
  .row-final td {
    background: #fffdf5;
  }
  .row-final .col-time {
    background: #fef9e7;
  }
  .ko-matchup-line {
    font-size: 8.8pt;
    font-weight: 900;
    color: #0f172a;
    line-height: 1.2;
  }
  .ko-games-times {
    margin-top: 0.55mm;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 6.6pt;
    font-weight: 600;
    color: #64748b;
    line-height: 1.15;
  }
  .ko-score-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.5mm;
  }
  .ko-g {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border: 1.15px solid #94a3b8;
    border-radius: 1.5mm;
    background: #ffffff;
    padding: 0.55mm 0.8mm 0.7mm 0.8mm;
    height: 8.6mm;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .ko-g-lbl {
    font-size: 6.6pt;
    font-weight: 800;
    color: #64748b;
    line-height: 1;
  }
  .ko-g-val {
    font-size: 9.2pt;
    font-weight: 900;
    color: #94a3b8;
    line-height: 1.1;
  }

  .row-break td,
  .row-idle td,
  .row-award td {
    padding-top: 1.2mm;
    padding-bottom: 1.2mm;
  }
  .row-break td {
    background: #f8fafc;
  }
  .row-idle td {
    background: #fafafa;
  }
  .row-award td {
    background: #fffbeb;
  }
  .span-banner {
    text-align: center;
    font-size: 8.6pt;
    font-weight: 800;
    color: #475569;
  }
  .row-idle .span-banner {
    color: #94a3b8;
    font-weight: 700;
  }
  .row-award .span-banner {
    color: #b45309;
    font-size: 9pt;
  }

  /* Bottom Split: Bottom-Left Rules & Notes | Bottom-Right Draw Code Lookup Table */
  .bottom-grid {
    flex-shrink: 0;
    display: grid;
    grid-template-columns: 60mm 1fr;
    column-gap: 4mm;
    align-items: stretch;
  }
  .bottom-left {
    display: flex;
    flex-direction: column;
    gap: 2.5mm;
  }
  .info-box {
    border: 1.2px solid #cbd5e1;
    border-radius: 2.4mm;
    background: #f8fafc;
    padding: 2.4mm 2.8mm;
    font-size: 7.4pt;
    line-height: 1.5;
    color: #334155;
  }
  .info-box-title {
    font-size: 8.4pt;
    font-weight: 900;
    color: #0f172a;
    margin-bottom: 1.1mm;
  }
  .info-box strong {
    color: #0f172a;
    font-weight: 800;
  }
  .notes-box {
    flex: 1;
    border: 1.2px dashed #cbd5e1;
    border-radius: 2.4mm;
    background: #ffffff;
    padding: 2.2mm 2.8mm;
    display: flex;
    flex-direction: column;
  }
  .notes-title {
    font-size: 7.8pt;
    font-weight: 800;
    color: #64748b;
  }

  /* Bottom-Right Draw Code Table */
  .roster-zone {
    display: flex;
    flex-direction: column;
    gap: 1.5mm;
  }
  .roster-zone-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .roster-zone-title {
    margin: 0;
    font-size: 9pt;
    font-weight: 900;
    color: #0f172a;
  }
  .roster-zone-sub {
    font-size: 7.2pt;
    font-weight: 700;
    color: #64748b;
  }
  .roster-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2.6mm;
    align-items: start;
  }
  .roster-card {
    border: 1.2px solid #cbd5e1;
    border-radius: 2.2mm;
    overflow: hidden;
    background: #ffffff;
  }
  .roster-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1mm;
    padding: 1.4mm 2.2mm;
    background: #f8fafc;
    border-bottom: 1px solid #cbd5e1;
  }
  .roster-badge {
    display: inline-block;
    padding: 0.3mm 1.7mm;
    border-radius: 1.2mm;
    font-size: 7.8pt;
    font-weight: 900;
  }
  .roster-hint {
    font-size: 6.6pt;
    font-weight: 700;
    color: #64748b;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  .roster-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  .roster-table thead th {
    background: #f1f5f9;
    border-bottom: 1px solid #cbd5e1;
    border-right: 1px solid #e2e8f0;
    padding: 1.1mm 1.4mm;
    font-size: 7.1pt;
    font-weight: 800;
    color: #475569;
    text-align: left;
  }
  .roster-table thead th:last-child {
    border-right: none;
    text-align: center;
  }
  .r-idx-h {
    width: 5.8mm;
    text-align: center !important;
  }
  .r-name-h {
    width: auto;
  }
  .r-code-h {
    width: 19mm;
  }
  .roster-table tbody tr {
    border-bottom: 1px solid #e2e8f0;
  }
  .roster-table tbody tr:last-child {
    border-bottom: none;
  }
  .roster-table td {
    border-right: 1px solid #e2e8f0;
    padding: 1.15mm 1.5mm;
    height: 7.2mm;
    vertical-align: middle;
  }
  .roster-table td:last-child {
    border-right: none;
  }
  .r-idx {
    text-align: center;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 7.2pt;
    font-weight: 700;
    color: #94a3b8;
  }
  .r-name {
    font-size: 8.4pt;
    font-weight: 800;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .r-code {
    background: #ffffff;
  }

  /* Footer */
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 2mm;
    border-top: 1px solid #e2e8f0;
    font-size: 7.5pt;
    font-weight: 600;
    color: #64748b;
    flex-shrink: 0;
  }
</style>
</head>
<body>
  <div class="page">
    <header class="header">
      <div class="header-left">
        <div class="title-row">
          <span class="court-pill">場地 ${court}</span>
          <h1 class="main-title">${escapeHtml(exportTitle)}・場地 ${court}</h1>
        </div>
        <p class="subtitle">本場地賽程：${escapeHtml(courtSummaries[court])}</p>
      </div>
      <div class="header-right">
        <div class="event-date">${escapeHtml(data.date)} · ${escapeHtml(data.startTime)}–${endClock}</div>
        <div class="event-meta">小組賽 ${groupCount} 場 ＋ 淘汰賽 ${koCount} 場 · 15 分制</div>
      </div>
    </header>

    <main class="content">
      <!-- Top: Full-width Court Schedule with Enlarged Score Boxes -->
      <section class="schedule-section">
        <div class="section-bar">
          <h2 class="section-title">場地 ${court} 賽程時間表</h2>
          <span class="section-sub">積分賽單局 15 分（10 分鐘）・淘汰賽 BO3 15 分</span>
        </div>
        <table class="sched-table">
          <thead>
            <tr>
              <th class="col-time">時間 / 時段</th>
              <th class="col-stage">組別 / 賽制</th>
              <th class="col-matchup">對戰組合</th>
              <th class="col-score">比分紀錄</th>
            </tr>
          </thead>
          <tbody>
            ${timeline.map(renderScheduleRow).join('')}
          </tbody>
        </table>
      </section>

      <!-- Bottom: Left Rules & Notes | Right Pre-filled Draw Code Lookup Table -->
      <section class="bottom-grid">
        <div class="bottom-left">
          <div class="info-box">
            <div class="info-box-title">賽制與晉級判定簡則</div>
            <div><strong>積分賽：</strong>勝 1 場得 1 分，單局 15 分制。</div>
            <div><strong>同分判定：</strong>2 隊比對戰勝負；3 隊以上依序比「局差 → 分差 → 5 分加賽」。</div>
            <div><strong>O 組四強：</strong>各組第 1 ＋ 剩餘 6 組取 1，同組迴避配對。</div>
            <div><strong>S 組四強：</strong>各取前 2，跨組對戰（#1 vs #2）。</div>
          </div>
          <div class="notes-box">
            <div class="notes-title">場地紀錄 / 備註</div>
          </div>
        </div>

        <div class="roster-zone">
          <div class="roster-zone-header">
            <h2 class="roster-zone-title">抽籤組別代號對照表</h2>
            <span class="roster-zone-sub">抽籤後填入代號（如 O1-A、S2-C）</span>
          </div>
          <div class="roster-grid">
            ${renderRosterTable('O 組（9 組）', 'badge-o', ROSTER_O, 'O1–O3 · A/B/C')}
            ${renderRosterTable('S 組（8 組）', 'badge-s', ROSTER_S, 'S1–S2 · A/B/C/D')}
          </div>
        </div>
      </section>
    </main>

    <footer class="footer">
      <div>現場裁判／選手核對用・完賽請即時回報比分至大會紀錄台</div>
      <div>OSCAR x HAIX Badminton 2026 · Court ${court}</div>
    </footer>
  </div>
</body>
</html>`;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oscar-court-export-'));
  const chromeBin = findChromeBinary();

  try {
    for (const court of ['A', 'B', 'D']) {
      const htmlPath = path.join(tmpDir, `court-${court}.html`);
      fs.writeFileSync(htmlPath, buildCourtHtml(court), 'utf8');
      const fileUrl = pathToFileURL(htmlPath).href;

      const pdfOut = path.join(OUT_DIR, `場地${court}賽程表_A4.pdf`);
      const pngOut = path.join(OUT_DIR, `場地${court}賽程表_A4.png`);
      const profilePdf = path.join(tmpDir, `profile-${court}-pdf`);
      const profilePng = path.join(tmpDir, `profile-${court}-png`);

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
        `Exported 場地 ${court} -> ${path.relative(ROOT_DIR, pdfOut)} & ${path.relative(ROOT_DIR, pngOut)}`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
