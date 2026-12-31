// The Videos page: tabs, search, the large player and the words behind each Info button.
import { bindDialogs, openDialog } from './motion.js';
import './video.js';

const cards = [...document.querySelectorAll('.video')], tabs = [...document.querySelectorAll('[data-filter]')];
bindDialogs();

const list = document.querySelector('.videos'), search = document.getElementById('video-search'), empty = list.querySelector('.empty-state');
const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();
const words = new Map(cards.map(card => [card, plain(`${card.querySelector('h2').textContent} ${card.querySelector('[data-about]').content.textContent}`)]));
let tab = tabs[0].dataset.filter;

/** One tab at a time. A search looks through every tab, so while there is one, none is marked. */
function show() {
  const terms = plain(search.value).split(/\s+/).filter(Boolean);
  tabs.forEach(button => button.setAttribute('aria-pressed', String(!terms.length && button.dataset.filter === tab)));
  cards.forEach(card => { card.hidden = terms.length ? !terms.every(term => words.get(card).includes(term)) : card.dataset.category !== tab; });
  document.querySelector('.videos-rights').hidden = !cards.some(card => !card.hidden && card.dataset.category === 'music-videos');
  empty.hidden = cards.some(card => !card.hidden);
  empty.textContent = empty.hidden ? '' : `No videos match “${search.value.trim()}”.`;
}
tabs.forEach(button => button.addEventListener('click', () => { tab = button.dataset.filter; search.value = ''; show(); }));
search.addEventListener('input', show);
/** A link to one video, such as /videos/#norte, opens the tab it is in. */
function follow() {
  const card = cards.find(card => card.id === location.hash.slice(1));
  if (card) { tab = card.dataset.category; search.value = ''; }
  show();
  list.removeAttribute('data-first');
  card?.scrollIntoView();
}
window.addEventListener('hashchange', follow);
follow();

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
