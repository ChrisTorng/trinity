# 三位一體異端測驗・繁體中文版

原作：[wearsshoes/trinity](https://github.com/wearsshoes/trinity)，[原網站](https://blesswrong.com/)。本版為公開 Fork，保留原作署名與英文版本。採現代繁體中文及上帝版《和合本》用語，保留原作題目、選項順序、分支、正統標記、判定及續答機制。歷史註解與判定代表原作觀點，不是新教各宗派的共同標準。

使用 `src/quiz.ts` 作唯一分支資料來源，`zh/translation.js` 與 `zh/details.js` 提供本地化內容。

建置：`npm ci`、`npm run check`、`npx tsx zh/check.ts`、`npx vite build --config zh/vite.config.mjs`。部署目錄 `dist-zh`。

GitHub Pages 需在 Settings → Pages → Source 選擇 GitHub Actions。
