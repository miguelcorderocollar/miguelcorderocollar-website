// Runs on every page: the dot graphics, the paper switch and how a page opens.
import 'miguel-personal-style/element';
import { motion } from './motion.js';

const root = document.documentElement;
const button = document.querySelector('[data-paper-switch]');
const system = matchMedia('(prefers-color-scheme: light)');
const stored = () => { try { return localStorage.getItem('mcc-paper'); } catch { return null; } };
function setPaper(white) {
  root.classList.toggle('mcc-light', white);
  document.querySelector('meta[name="theme-color"]').content = white ? '#ffffff' : '#000000';
  const label = white ? 'Switch to dark view' : 'Switch to light view';
  button?.setAttribute('aria-label', label);
  button?.setAttribute('title', label);
}
button?.addEventListener('click', () => {
  const white = !root.classList.contains('mcc-light');
  try { localStorage.setItem('mcc-paper', white ? 'white' : 'black'); } catch { /* Storage is optional. */ }
  setPaper(white);
});
// Until the reader chooses, the paper follows the system setting.
system.addEventListener('change', () => { if (!stored()) setPaper(system.matches); });
setPaper(root.classList.contains('mcc-light'));

// The homepage's words arrive in reading order. Section pages open with CSS alone (see .opener in site.css).
const group = document.querySelectorAll('[data-reveal-group] > *');
if (group.length) motion.revealOnce(group);
document.querySelectorAll('.mcc-button, [data-press]').forEach(control => control.setAttribute('data-mcc-press', ''));
const more = document.querySelector('.nav-more');
if (more) motion.bindPopover(document.getElementById('nav-more'), more);
