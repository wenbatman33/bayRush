# Bay Rush 灣區狂奔

線上試玩：https://wenbatman33.github.io/bayRush/

寫實風格的 3D 無盡跑酷遊戲，場景是舊金山風的陡坡街道。手機與 PC 都能玩。

- 引擎：Three.js（WebGPU，不支援時自動改用 WebGL2）＋ Vite
- 角色動作：真人動作捕捉（跑步、三種跳躍、滑鏟、翻滾、跌倒）
- 布料：即時 Verlet 模擬，會受跑速、換道、起跳與落地影響

## 開發

```bash
npm install
npm run dev      # 手機可用同一個 Wi-Fi 開啟終端機顯示的 Network 網址
npm run build
```

## 操作

| 動作 | 手機 | 鍵盤 |
|---|---|---|
| 換道 | 左右滑 | ← → / A D |
| 跳躍 | 上滑 | ↑ / W / 空白鍵 |
| 滑鏟（空中按則落地翻滾） | 下滑 | ↓ / S |
| 暫停 | 右上角按鈕 | P / Esc |

## 除錯參數

網址加上：`?q=high|mid|low` 指定畫質，`?webgl` 強制 WebGL2，`?bot` 自動遊玩。

## 結構

| 路徑 | 內容 |
|---|---|
| `src/config.js` | 所有手感與鏡頭數值 |
| `src/player/` | 角色動畫、布料模擬 |
| `src/world/` | 坡道、街區、建築、車輛、植栽、材質 |
| `src/game/` | 規則、關卡生成、UI、音效 |
| `src/render/pipeline.js` | 後製（AO、泛光、速度模糊、調色） |
| `tools/` | 素材下載、動捕轉接、壓縮、自動測試 |

素材授權見 [CREDITS.md](CREDITS.md)，打磨計畫見 [ROADMAP.md](ROADMAP.md)。
