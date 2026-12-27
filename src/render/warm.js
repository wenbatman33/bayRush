// WebGPU 啟動用的平行編譯。
// 瀏覽器會把同步建立的 pipeline 在顯示卡程序裡一個一個編，首次開啟要十幾秒，而且 JS 這邊看不出來，
// 結果是載入畫面消失後才凍結。這裡在暖機期間改用非同步建立，讓上百組同時編譯：
// 先回傳佔位物件並略過用到它的繪製，全部編完後 finish() 再換成真正的 pipeline。
// 依賴 three.js 內部結構（renderer._pipelines.caches、backend.get），升級 three 後要重跑 tools/hitch.py。
export function parallelPipelines(renderer) {
  const backend = renderer.backend, dev = backend.device, holders = new Map(), jobs = [], enc = GPURenderPassEncoder.prototype, saved = {}, skip = new WeakSet(); let done = 0;
  dev.createRenderPipeline = d => {
    if (!d.label?.startsWith('renderPipeline_')) return GPUDevice.prototype.createRenderPipeline.call(dev, d); // 產生 mipmap 等工具用的照舊
    const h = {}; jobs.push(dev.createRenderPipelineAsync(d).then(p => { holders.set(h, p); done++; })); holders.set(h, null); return h;
  };
  for (const k of ['setPipeline', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect']) saved[k] = enc[k];
  enc.setPipeline = function (p) { if (holders.has(p)) { skip.add(this); return; } skip.delete(this); saved.setPipeline.call(this, p); };
  for (const k of ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect']) enc[k] = function (...a) { if (!skip.has(this)) saved[k].apply(this, a); };
  const restore = () => { delete dev.createRenderPipeline; Object.assign(enc, saved); };
  return {
    restore,
    async finish(progress) {
      const tick = setInterval(() => progress(done / Math.max(1, jobs.length)), 100);
      try { await Promise.all(jobs); } finally { clearInterval(tick); restore(); }
      let n = 0; for (const p of renderer._pipelines.caches.values()) { const d = backend.get(p), real = holders.get(d.pipeline); if (real) { d.pipeline = real; n++; } }
      if (n !== jobs.length) throw new Error(`pipeline 暖機不完整：${n}/${jobs.length}`);
    },
  };
}
