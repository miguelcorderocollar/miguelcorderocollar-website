// The Videos page: tabs, the large player and the words behind each Info button.
import { bindDialogs, openDialog } from './motion.js';
import './video.js';

const cards = [...document.querySelectorAll('.video')], tabs = [...document.querySelectorAll('[data-filter]')];
bindDialogs();

function show(filter) {
  tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.filter === filter)));
  cards.forEach(card => { card.hidden = filter !== 'all' && card.dataset.category !== filter; });
}
tabs.forEach(tab => tab.addEventListener('click', () => show(tab.dataset.filter)));

/** Fills a dialog from a template in the card and opens it. */
function open(name, card, template) {
  const dialog = document.getElementById(name), content = document.getElementById(`${name}-content`);
  document.getElementById(`${name}-heading`).textContent = card.querySelector('h2').textContent;
  document.getElementById(`${name}-label`).textContent = card.querySelector('[data-about]').dataset.label;
  content.replaceChildren(card.querySelector(template).content.cloneNode(true));
  openDialog(dialog);
  return content;
}
for (const card of cards) {
  card.querySelector('.video-open').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const player = open('video-dialog', card, '[data-player]').querySelector('site-video');
    player.querySelector('.mcc-player-play').focus({ preventScroll: true });
    player.play();
  });
  card.querySelector('[data-info]').addEventListener('click', () => open('about-dialog', card, '[data-about]'));
}
// Taking the player out of the page stops the video.
document.getElementById('video-dialog').addEventListener('close', () => document.getElementById('video-dialog-content').replaceChildren());
