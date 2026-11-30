# 第二屆 OSCAR 羽球錦標賽 2026 — 互動賽程系統

可部署於 **GitHub Pages** 的純靜態羽球賽程系統，支援管理者模式（Admin）與訪客唯讀檢視模式（Visitor）。

## 核心功能
1. **抽籤拖曳填入樹狀賽程圖**：在管理者模式中管理 O組 / S組名單（支援單筆與批次貼上），直接拖曳或點擊填入賽程槽位，亦支援槽位互換與一鍵隨機抽籤。
2. **分數輸入與自動積分判定**：點擊場次輸入比分，系統自動計算小組積分並依大會規則判定晉級，同時在樹狀圖每個晉級節點標示判定規則標籤（點擊可展開詳細數據）：
   - 基本積分排名
   - 規則 1：兩隊積分相等 → 彼此對戰勝負
   - 規則 2-1：三隊以上積分相等 → 相關隊伍「勝局和 − 負局和」
   - 規則 2-2：仍相等 → 相關隊伍「勝分和 − 負分和」
   - 規則 2-3：仍相等 → 自動標示需進行 **5 分制加賽**，管理者可直接登錄加賽結果
3. **一鍵查詢上場時間與場地**：點擊任一組別/選手，樹狀圖立即高亮相關場次並展開該隊專屬賽程時間表（含已確定場次、場地 A/B/D、實際鐘點時間及潛在晉級場次）。
4. **純 GitHub Pages 發布**：管理者可直接於網頁內輸入 Fine-Grained GitHub Personal Access Token（僅存於本機 `localStorage`），一鍵將 `public/data/tournament.json` commit 至 GitHub 觸發自動部署；亦支援離線匯出 / 匯入 JSON。

## 本地開發與測試
```bash
npm install
npm test        # 執行積分與平手規則引擎單元測試
npm run dev     # 啟動本地開發伺服器
npm run build   # 建置靜態網頁至 dist/
```

## 部署至 GitHub Pages
1. 將本專案推送至 GitHub Repository 的 `main` 分支。
2. 至 Repo 的 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。
3. 推送後 `.github/workflows/deploy.yml` 會自動建置並發布網站。
4. 訪客開啟網址即為唯讀模式；管理者可點擊右上角「管理者模式」或直接造訪 `?admin=1`。
