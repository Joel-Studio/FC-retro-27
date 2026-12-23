/* The game's build number. Bump it on every publish: open copies compare it with the published one and reload themselves when it is newer (js/updater.js). */
window.RUT_VERSION = 466;
/* v200 Lite mode: phones, tablets and weak computers (4 cores or 4 GB or less) get a lighter game: 2D Low graphics instead of WebGL 3D, drawing at 30 fps,
   no 3D pack scenes, fewer blur effects. Settings > Performance can force it on ('lite') or off ('full'). */
/* v441 (JODIO): only real phones and tablets, and truly weak computers (2 cores or 2 GB), get Lite by themselves. A laptop with a touch screen, 4 cores or 4 GB used to be taken for a phone. */
window.RUT_LITE = (function () {
  let s = {}; try { s = JSON.parse(localStorage.getItem('rut_settings') || '{}') || {}; } catch (e) { /* ignore */ }
  window.RUT_RES = s.res || 'auto';
  if (s.perf === 'lite') return true; if (s.perf === 'full') return false;
  const n = navigator, ua = n.userAgent || '', mob = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/i.test(ua) && n.maxTouchPoints > 1);
  return mob || (n.hardwareConcurrency || 8) <= 2 || (n.deviceMemory || 8) <= 2;
})();
window.RUT_LOW_GPU = window.RUT_LITE;
/* v441: HD = the 2K picture (1440 lines) with smooth edges, finer shadows and stronger contrast. Everywhere except in Lite mode or when 1080p is chosen in Settings > Performance. */
window.RUT_HD = !window.RUT_LITE && window.RUT_RES !== '1080';
window.RUT_DPR = () => window.RUT_LITE ? 1 : Math.min(2, Math.max(window.RUT_HD ? 1.5 : 1, window.devicePixelRatio || 1));
if (window.RUT_HD) document.documentElement.classList.add('hd');
if (window.RUT_LITE) document.documentElement.classList.add('lite');
