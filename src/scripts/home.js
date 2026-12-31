import { form } from 'miguel-personal-style/dots';
import '../lib/play-shape.js';
import { motion, toast } from './motion.js';
import { record } from './record.js';

// Occasional disclosures animate their state; keyboard input remains immediate.
document.querySelectorAll('main details').forEach(details => motion.bindDisclosure(details));

// The name in the masthead appears once the large one has scrolled out of view.
const name = document.getElementById('page-title');
new IntersectionObserver(([entry]) => document.body.classList.toggle('name-away', !entry.isIntersecting)).observe(name);

// The small forms stand still. One turns only while its link is hovered or focused.
function drawn(canvas) {
  if (canvas.dataset.form === 'record') return record(canvas, { cell: 4, gap: 0, accent: false });
  const handle = form(canvas, { shape: canvas.dataset.form, cell: 4 });
  new MutationObserver(() => handle.refresh()).observe(document.documentElement, { attributeFilter: ['class'] });
  return handle;
}
document.querySelectorAll('.collection-link').forEach(link => {
  const canvas = link.querySelector('canvas'), dots = canvas ? drawn(canvas) : link.querySelector('mcc-dots');
  // Hold it once it has arrived (the arrival takes about 0.6 s).
  setTimeout(() => { if (!link.matches(':hover, :focus-visible')) dots.pause(); }, 900);
  const on = () => dots.play(), off = () => dots.pause();
  link.addEventListener('pointerenter', on); link.addEventListener('pointerleave', off);
  link.addEventListener('focus', on); link.addEventListener('blur', off);
});

// Section index. Native anchors keep URL hashes and keyboard behaviour; the orange square follows the current section.
const toc = document.getElementById('TOC');
const sectionLinks = [...toc.querySelectorAll('a')];
const sections = sectionLinks.map(link => document.getElementById(link.hash.slice(1)));
const marker = toc.querySelector('.toc-marker');
let pending = false;
function update() {
  pending = false;
  let current = 0;
  sections.forEach((section, index) => { if (section.getBoundingClientRect().top <= 120) current = index; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = sections.length - 1;
  sectionLinks.forEach((link, index) => {
    if (index === current) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  });
  const link = sectionLinks[current];
  marker.style.setProperty('--toc-y', `${link.offsetTop + link.offsetHeight / 2 - 3}px`);
}
const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(update); } };
addEventListener('scroll', schedule, {passive: true});
addEventListener('resize', schedule);
addEventListener('load', schedule);
update();

// Curriculum: copy the Markdown CV. The confirmation is a toast at the bottom right.
const button = document.getElementById('copy-markdown-button');
button?.addEventListener('click', async () => {
  button.disabled = true;
  try {
    const response = await fetch(button.dataset.markdownSource, {cache: 'no-store'});
    if (!response.ok) throw new Error(`Failed to load markdown (${response.status})`);
    await navigator.clipboard.writeText(await response.text());
    toast('CV copied as Markdown');
  } catch (error) {
    console.error(error);
    toast('Could not copy the CV right now');
  } finally {
    button.disabled = false;
  }
});
