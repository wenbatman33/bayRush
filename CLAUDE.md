# Bay Rush 開發須知

- 回覆與文件使用繁體中文，技術名詞保留英文。
- 手感數值只改 `src/config.js`，不要散落在各檔案。
- 主角是**滑板少年**，不是跑者。道路要**誇張曲折**，不可退回直線。
- 座標：`s` 是沿路前進距離、`x` 是橫向偏移。先照直路寫 `mat(x, y, -s, …)`，再用 `Path.bend()` 彎到實際道路；世界座標用 `Path.point(x, s)`，不可再假設 `z = -s`。
- 長車輛（巴士、貨車、斜坡）只能放在緩彎，用 `Path.tight()` 判斷。馬路上**不可出現纜車、火車或鐵軌**；大車在 `src/world/traffic.js`，各地區用哪幾種看 `themes.js` 的 `ride`／`oncoming`，車頂一律 3.12 公尺平頂，相鄰兩台必為不同車種。
- 難度：等級門檻在 `CFG.levels`，連續曲線用 `hardness(s)`／`speedAt(s)`；改完用機器人跑多局，確認沒有必死局面。
- 動作分三層：動捕片段 → `Spring` 彈簧（髖、肩、手臂的延遲與回彈）→ IK（腳、抓板、摸地）。空中曲線改 `TUCK`、`POP` 關鍵點。
- 速度感來源：實際速度（`CFG.speed`）、低鏡頭與 FOV、朝路面消失點的模糊、風線 `streaks()`、路面橫縫、路緣反光柱。遊戲時間必須等於真實時間，低幀數時拆小步追上，不可鉗制成慢動作。
- 角色滑板站姿為 goofy（右腳在前）。腳由 `Player.leg()` 的 IK 固定在板上，換動作片段不必手動對齊腳。
- 大量重複的物件一律走 `Pool`（instancing）。新增物件前先看 draw call 與三角形數，手機目標：draw call < 600、三角形 < 110 萬。
- `hi` 為 false 時是手機路徑，新增效果必須提供降級版本。
- 不使用 Subway Surfers 的角色、美術、名稱或音樂，全部維持原創或授權素材；新增素材要登記在 `CREDITS.md`。
- 改動後的檢查：開 `npx vite --port 5199`，再執行
  `python3 tools/play.py 'webgl&q=mid' 420x860 /tmp/m "__g.game.reset(5);__g.game.start();__g.step(330)"`
  會產生截圖並列出錯誤。這是手動推進，發布前還要用 `tools/live.py` 測真實執行迴圈（曾因此漏掉負時間差的 bug）。`__g.step(n)` 可逐幀推進並由機器人操作。
- 手機與非 Chromium 瀏覽器一律走 WebGL2（iPhone 的 WebGPU 曾整片空白）；改動後用 `python3 tools/safari.py <網址> /tmp/s.png` 以 WebKit 測 iPhone。
- 啟動成本：手機編譯 shader 很慢。材質參數一律用 `uniform()`，不要把常數寫死在節點裡；新增材質後跑 `tools/startup.py`，`link` 應維持在 100 以下。
- 電腦高畫質（WebGPU）啟動時由 `src/render/warm.js` 把全部 shader 平行編譯完才放行；新增物件要在啟動時就存在場景中（可隱藏），否則遊戲中第一次出現會卡。改材質或升級 three 後跑 `tools/hitch.py`，「遊戲中編譯」應接近 0、最長凍結低於 300 毫秒。
- 無頭 Chrome 截不到 WebGPU 畫布，要驗證 WebGPU 需先畫到 RenderTarget 再讀回。
- 風景：資料全在 `src/world/themes.js`，`path.region(s)` 決定所在區域。新增風景＝一筆 theme、一組建築、一個 `vista.js` 遠景、一座入口門。用 `python3 tools/regions.py out.png` 產生三區對照圖。
- 路面**不可像田徑跑道**：不畫連續的車道長線，車道只用斷續的石材或短虛線暗示。
- 表面材質：所有貼圖合成一組 texture array（`surfaces.js`），`Geo` 零件以 `SURF` 名稱上色，經 `fuse()` 併成一次 draw call。新貼圖加進 `tools/pack_layers.mjs` 與 `LAYERS`，兩邊順序與名稱要一致。
- **離地後不可換道**（`Game.input`），只接受落地前 0.13 秒內的預先輸入；因此車頂末端後方要留足落地距離（`Spawner.vehicle`）。
- 主角設定是**有自信的街頭少年**：捲髮、寬鬆 T 恤、寬褲、條紋護腕，挺胸、抬頭看路、選單插腰直視鏡頭（`CFG.attitude`）。要的是高解析度 3D 人物，不是 2D 插畫感。
- 主角模型（`design/` 只留在本機、不進 git）：原檔 `design/hero/hero_highres.glb` → `tools/build_hero.py`（Blender：修瑕疵、權重、減面）→ `tools/rig_hero.mjs`（骨架與動捕取自 `design/hero/skater3.glb`）→ `hero_hi.glb`（電腦，9 萬面、4K）與 `hero_mid.glb`（手機，3.6 萬面、2K）。亮度調 `CFG.look`，衣襬與頭髮飄動調 `CFG.sway`。
- 手臂不可穿進上衣：動作最後一律經 `Player.clear()` 推到 `CFG.tee.clear` 橢圓外。換道傾身與撐地滑行的幅度在 `CFG.move`；換主角時手臂與腿長會變，要重調 `slideLean`、`slideHand`、`tuck`，確認手碰地、膝蓋不穿板。
