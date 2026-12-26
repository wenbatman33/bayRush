# Bay Rush 灣區狂奔

線上試玩：https://wenbatman33.github.io/bayRush/

寫實風格的 3D 無盡滑板遊戲，場景是舊金山風的陡坡街道與九曲花街式髮夾彎。手機與 PC 都能玩。

- 引擎：Three.js（WebGPU，不支援時自動改用 WebGL2）＋ Vite
- 角色動作：真人滑板動作捕捉（滑行、蹬地、壓彎、蹲低、起跳、摔板），雙腳以 IK 固定在板上
- 特技：Ollie、Kickflip、Heelflip、Shove-it、360 Flip、Boardslide；滯空夠長時會自動做 Indy／Melon 抓板
- 難度：10 級，速度、彎度、障礙密度持續上升，並陸續加入來車、路口橫向車流、雙線封鎖、連續組合
- 道路：程式生成的連續髮夾彎，樹籬、花圃、房屋與地形都沿彎道建立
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
| Ollie／翻板 | 上滑 | ↑ / W / 空白鍵 |
| 蹲低（空中按則快速落地） | 下滑 | ↓ / S |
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
