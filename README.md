# 第二屆 OSCAR x HAIX 羽球錦標賽 2026 — 互動賽程系統

可部署於 **GitHub Pages** 的純靜態羽球賽程系統，支援**訪客唯讀檢視模式（Visitor）**、**管理者模式（Admin）**，以及**純白底 A4 賽程圖與時間總表匯出（PDF / PNG）**。

- **線上網站**：https://romanycc.github.io/oscar-badminton-2026/
- **比賽時間**：170 分鐘＋頒獎（場地 A / B / D，全程 15 分制）

---

## 賽程結構與晉級規則（v2）

### O 組（9 隊：O1 / O2 / O3 各 3 隊循環）
- **小組積分賽（0–70 min）**：`O1`（場地 D / A / B）、`O2`（場地 D）、`O3`（場地 D），每組 3 場，共 9 場，單局 15 分制（10 min / 場）。
- **晉級資格**：
  - `O1 #1`、`O2 #1`、`O3 #1` 亮**綠燈**直接晉級四強。
  - 剩餘 6 組跨組比較積分（依序比積分 → 局差 → 分差 → 5 分制加賽），最高分 1 組亮**紅燈**外卡晉級，並於介面顯示明確晉級理由。
- **四強賽（75–105 min，BO3 15 分制，場地 A / B）**：採**同組迴避配對**
  - `O組四強賽 #1`（場地 A）：`雙晉級組第 1` vs `他組積分較低者`
  - `O組四強賽 #2`（場地 B）：`雙晉級組外卡` vs `他組積分較高者`
- **冠軍賽（110–140 min，BO3 15 分制，場地 A）**：四強勝者對戰（105–110 為 5 分鐘決賽前休息）。

### S 組（8 隊：S1 / S2 各 4 隊循環）
- **小組積分賽（0–70 min）**：`S1`（場地 A，6 局）、`S2`（場地 B，6 局），共 12 場，單局 15 分制（10 min / 場）。
- **晉級資格**：`S1` 與 `S2` 各取前 2 名亮**綠燈**晉級四強。
- **四強賽（105–130 min，BO3 15 分制，場地 B / D）**：跨組對戰
  - `S組四強賽 #1`（場地 B）：`S1 #1` vs `S2 #2`
  - `S組四強賽 #2`（場地 D）：`S2 #1` vs `S1 #2`
- **冠軍賽（140–170 min，BO3 15 分制，場地 B）**：四強勝者對戰（130–140 為 10 分鐘決賽前休息）。

### 大會同分判定規則
1. **基本積分**：勝 1 場得 1 分，負 0 分。
2. **規則 1（兩隊積分相等）**：以兩隊彼此對戰結果判定，勝者排名在前。
3. **規則 2（三隊以上積分相等）**：以相關同分隊伍彼此間之對戰成績計算，依序判定：
   - **規則 2-1**：「勝局和 − 負局和」大者為勝。
   - **規則 2-2**：仍相等時，「勝分和 − 負分和」大者為勝。
   - **規則 2-3**：仍相等時，系統自動標示需進行 **5 分制加賽**，管理者可直接登錄加賽排名。

---

## 核心功能
1. **四大檢視頁籤 + 淺／深色主題**：
   - **賽程圖**：小組循環 → 四強 → 冠亞軍 → 最終名次互動樹狀圖（桌機橫向動態 SVG 連線／手機分段檢視）。
   - **積分榜**：各小組完整勝敗、積分、局差、分差與同分判定依據。
   - **時間表**：支援 `O 組賽程`、`S 組賽程`、`全部賽程` 三種切換，提供「精簡總覽」與逐時段「賽程細節」。
   - **名單**：檢視各槽位抽籤結果與所有登錄配對名單。
2. **一鍵查詢上場時間與場地**：點擊任一槽位或選手姓名，立即高亮相關場次並展開專屬時間表抽屜（顯示確切鐘點、場地、賽果與潛在淘汰賽路徑）。
3. **管理者模式（Admin）**：支援新增／批次貼上名單、拖曳或點選抽籤、槽位互換、一鍵隨機抽籤、點擊場次計分、登錄 5 分制加賽，以及透過 GitHub Contents API 一鍵發布 `public/data/tournament.json`（PAT 僅存於本機 `localStorage`）。
4. **純白底 A4 列印匯出（PDF + 高解析 PNG）**：內建 Headless Chrome 匯出腳本，一鍵產生最新 O 組賽程圖、S 組賽程圖（橫向 A4，不含積分榜）與全場時間總表（直向 A4）。

---

## 本地開發、測試與匯出指令

```bash
npm install

# 開發與建置
npm run dev               # 啟動本地開發伺服器
npm run build             # TypeScript 型別檢查 + Vite 靜態建置 (dist/)
npm test                  # 執行全部 50 項 Vitest 單元測試

# 純白底 A4 列印圖檔匯出（讀取 public/data/tournament.json，輸出至 exports/）
npm run export:brackets   # 匯出 O 組 / S 組橫向 A4 賽程圖（PDF + PNG）
npm run export:timetable  # 匯出全場時間總表直向 A4（PDF + PNG）
npm run export:courts     # 匯出各場地（A / B / D）專屬直向 A4 賽程表＋右下角抽籤代號表
npm run export:all        # 一次匯出全部賽程圖、時間總表與各場地賽程表
```

> 匯出腳本需本機安裝 Google Chrome 或 Chromium（macOS 預設自動偵測 `/Applications/Google Chrome.app`，亦可透過環境變數 `CHROME_PATH` 指定路徑）。

---

## 專案目錄結構

```text
├── public/data/tournament.json   # 線上賽程與名單資料（v2 schema）
├── scripts/
│   ├── export-brackets.mjs         # O 組 / S 組橫向 A4 賽程圖匯出腳本
│   ├── export-timetable.mjs        # 全場時間總表直向 A4 匯出腳本
│   └── export-court-timetables.mjs # 各場地（A / B / D）賽程表＋抽籤代號對照表匯出腳本
├── exports/                        # 最新匯出的 PDF / PNG 檔案
│   ├── O組賽程圖_A4橫向.{pdf,png}
│   ├── S組賽程圖_A4橫向.{pdf,png}
│   ├── 時間總表_A4.{pdf,png}
│   └── 場地{A,B,D}賽程表_A4.{pdf,png}
└── src/
    ├── data/defaultTournament.ts # v2 預設賽程、槽位與 19 時段定義
    ├── engine/
    │   ├── tiebreaker.ts         # 積分與平手判定引擎
    │   ├── bracketResolver.ts    # O/S 晉級、外卡、同組迴避與 v1→v2 遷移
    │   ├── scheduleCalculator.ts # 選手專屬時間與場地推算
    │   └── *.test.ts             # 50 項單元測試（積分、時間、Excel 完整性）
    ├── components/               # 賽程圖、積分榜、時間表、名單、管理面板等介面
    └── services/storage.ts       # 本機草稿、JSON 匯出入與 GitHub API 發布
```

---

## 部署至 GitHub Pages
1. 將本專案推送至 GitHub Repository 的 `main` 分支。
2. 至 Repo 的 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。
3. 推送後 `.github/workflows/deploy.yml` 會自動建置並發布網站。
4. 訪客開啟網址即為唯讀模式；管理者可點擊右上角「管理」或直接造訪 `?admin=1`。
