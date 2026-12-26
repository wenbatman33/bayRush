const $ = i => document.getElementById(i), show = k => ['load', 'menu', 'hud', 'paused', 'over'].forEach(i => { $(i).hidden = ![].concat(k).includes(i); });
export class UI {
  constructor() { this.last = {}; this.pw = {}; }
  bind(g, audio, tier, setTier) { this.g = g; $('go').onclick = () => g.start(); $('again').onclick = () => { g.start(); }; $('home').onclick = $('quit').onclick = () => g.menu(); $('resume').onclick = () => g.pause(false); $('pauseb').onclick = () => g.pause(); const s = $('snd'), l = () => s.textContent = '音效：' + (audio.on ? '開' : '關'); l(); s.onclick = () => { audio.toggle(); l(); }; $('q').textContent = '畫質：' + { high: '高', mid: '中', low: '低' }[tier]; $('q').onclick = () => setTier({ high: 'mid', mid: 'low', low: 'high' }[tier]); }
  menu(best) { show('menu'); $('best').textContent = best ? '最高分 ' + best.toLocaleString() : ''; } hud() { show('hud'); this.last = {}; } pause(v) { show(v ? ['hud', 'paused'] : 'hud'); }
  set(k, v) { if (this.last[k] !== v) { this.last[k] = v; return true; } }
  tick(g, NAME) { const s = Math.round(g.score); if (this.set('s', s)) $('score').textContent = s.toLocaleString(); if (this.set('m', g.mult)) $('mult').textContent = g.mult > 1 ? '×' + g.mult : ''; const c = Math.round(Math.max(0, g.comboT) / 3.2 * 50) * 2; if (this.set('c', c)) $('combo').firstChild.style.width = c + '%'; const v = Math.round(g.speed * 3.6); if (this.set('v', v)) $('spd').textContent = v; const d = Math.round(g.player.s); if (this.set('d', d)) $('dist').textContent = d.toLocaleString() + ' m'; if (this.set('n', g.coins)) $('coins').lastChild.textContent = g.coins; if (this.set('w', g.stumbleT > 0)) $('hud').classList.toggle('warn', g.stumbleT > 0);
    for (const k in g.pow) { const on = g.pow[k] > 0; let e = this.pw[k]; if (on && !e) { e = this.pw[k] = document.createElement('div'); e.append(NAME[k], document.createElement('b')); $('pw').append(e); } if (e) { e.hidden = !on; if (on) e.lastChild.style.width = Math.min(100, g.pow[k] / ({ magnet: 10, double: 12, boots: 10, shield: 20 }[k]) * 100) + '%'; } } }
  trick(n, v, m) { const t = $('trick'); t.firstChild.textContent = n; t.lastChild.textContent = v ? '+' + v.toLocaleString() + (m > 1 ? '  ×' + m : '') : ''; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); } coin() {} warn() { this.trick('站穩！', 0, 0); } hit() {}
  over(s, c, d, best, nb) { show('over'); $('ot').textContent = nb ? '新紀錄！' : '撞上了'; $('os').textContent = s.toLocaleString(); $('od').textContent = `${d.toLocaleString()} m，${c} 枚金幣，最高分 ${best.toLocaleString()}`; }
  progress(p) { $('bar').style.width = $('loadt').textContent = '', $('bar').style.width = p * 100 + '%'; $('loadt').textContent = `載入街區 ${Math.round(p * 100)}%`; } fail(m) { $('loadt').textContent = m; }
}
export function bindInput(g, el) {
  const K = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'down', KeyS: 'down', KeyP: 'pause', Escape: 'pause', Enter: 'go' };
  addEventListener('keydown', e => { const k = K[e.code]; if (!k || (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space'))) return; e.preventDefault(); if (!e.repeat) g.input(k); });
  // a swipe fires as soon as it is long enough, not on release, so it feels instant; one finger can chain swipes
  let id = null, x, y, t; el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; t = 0; el.setPointerCapture?.(id); el.focus({ preventScroll: true }); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x, dy = e.clientY - y, T = Math.max(22, Math.min(innerWidth, innerHeight) * .055); if (Math.max(Math.abs(dx), Math.abs(dy)) < T) return; const k = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'down'; if (k !== t) g.input(k); t = k; x = e.clientX; y = e.clientY; });
  const up = e => { if (e.pointerId === id) id = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  document.addEventListener('visibilitychange', () => { if (document.hidden) g.pause(true); });
}
