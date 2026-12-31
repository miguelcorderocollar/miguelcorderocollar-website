// <site-video>: our cover and controls around YouTube's player. YouTube's script and frame load on the first play.
// The controls sit under the picture, never on top of it: YouTube does not allow anything over its player.
const API = 'https://www.youtube.com/iframe_api';
const PATIENCE = 15000; // milliseconds before a player that never answers becomes a link
const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

let api;
const loadApi = () => api ??= new Promise((resolve, reject) => {
  window.onYouTubeIframeAPIReady = () => resolve(window.YT);
  const script = Object.assign(document.createElement('script'), { src: API, async: true });
  script.onerror = () => { api = undefined; script.remove(); reject(new Error('YouTube could not be reached.')); };
  document.head.append(script);
});

class SiteVideo extends HTMLElement {
  #player = null; #ready = false; #loading = false; #playing = false; #frame = 0; #held = 0; #waiting = 0;
  #otherStarted = event => { if (event.detail !== this && this.#ready) this.#player.pauseVideo(); };
  #fullChanged = () => {
    const full = document.fullscreenElement === this;
    for (const name of ['mcc-style', 'mcc-dark']) this.classList.toggle(name, full);
    this.full.textContent = full ? 'Exit full screen' : 'Full screen';
  };

  connectedCallback() {
    const find = selector => this.querySelector(selector);
    this.stage = find('.video-stage'); this.cover = find('.video-cover'); this.button = find('.mcc-player-play');
    this.seek = find('input'); this.time = find('.mcc-player-time'); this.mute = find('[data-mute]'); this.full = find('[data-full]'); this.buttons = find('.video-buttons'); this.status = find('.video-status');
    this.name = this.dataset.name; this.duration = Number(this.dataset.duration);
    // An iPhone cannot put our own box in full screen, so there YouTube keeps its controls, which can.
    this.full.hidden = !document.fullscreenEnabled;

    this.cover.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.button.focus({ preventScroll: true });
      this.#start();
    });
    this.button.addEventListener('click', () => this.#playing ? this.#player.pauseVideo() : this.play());
    // The picture follows while dragging; YouTube fetches the new place when the drag ends.
    this.seek.addEventListener('input', () => { this.#held = Infinity; this.#player.seekTo(Number(this.seek.value), false); this.#show(Number(this.seek.value)); });
    this.seek.addEventListener('change', () => { this.#held = performance.now() + 600; this.#player.seekTo(Number(this.seek.value), true); });
    this.mute.addEventListener('click', () => {
      const muted = this.mute.getAttribute('aria-pressed') !== 'true';
      if (muted) this.#player.mute(); else this.#player.unMute();
      this.mute.setAttribute('aria-pressed', String(muted));
    });
    this.full.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : this.requestFullscreen());
    document.addEventListener('mcc-audio-start', this.#otherStarted);
    document.addEventListener('fullscreenchange', this.#fullChanged);
  }

  disconnectedCallback() {
    document.removeEventListener('mcc-audio-start', this.#otherStarted);
    document.removeEventListener('fullscreenchange', this.#fullChanged);
    this.#reset();
  }

  /** Starts the video. Call it from a click, or the browser may refuse to play with sound. */
  play() { if (this.#ready) this.#player.playVideo(); else this.#start(); }

  async #start() {
    if (this.#loading) return;
    this.#loading = true;
    this.status.textContent = ''; this.time.textContent = 'Loading…';
    this.#waiting = setTimeout(() => this.#fail(), PATIENCE);
    try {
      const YT = await loadApi();
      if (!this.isConnected || !this.#loading) return;
      const place = document.createElement('div');
      this.stage.prepend(place);
      this.#player = new YT.Player(place, {
        host: 'https://www.youtube-nocookie.com', videoId: this.dataset.youtube, width: '100%', height: '100%',
        playerVars: { autoplay: 1, controls: document.fullscreenEnabled ? 0 : 1, playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: () => {
            this.#ready = true; clearTimeout(this.#waiting); this.#show(0);
            this.#player.getIframe().title = this.name;
            this.cover.hidden = true;
            this.seek.disabled = this.buttons.hidden = false;
          },
          onStateChange: ({ data }) => {
            if (data === YT.PlayerState.ENDED) return this.#reset();
            const playing = data === YT.PlayerState.PLAYING || data === YT.PlayerState.BUFFERING;
            if (playing && !this.#playing) document.dispatchEvent(new CustomEvent('mcc-audio-start', { detail: this }));
            this.#playing = playing;
            this.#state();
          },
          onError: () => this.#fail(),
        },
      });
    } catch (error) { console.error(error); this.#fail(); }
  }

  #fail() {
    this.#reset();
    const link = Object.assign(document.createElement('a'), { href: this.cover.href, textContent: 'Watch it on YouTube' });
    this.status.replaceChildren('The video could not be loaded here. ', link);
  }

  // Back to our cover, so a finished video never ends on YouTube's suggestions.
  #reset() {
    cancelAnimationFrame(this.#frame); clearTimeout(this.#waiting);
    if (document.fullscreenElement === this) document.exitFullscreen();
    this.#player?.destroy();
    this.#player = null; this.#ready = this.#loading = this.#playing = false; this.#held = 0;
    this.stage.replaceChildren(this.cover);
    this.cover.hidden = false;
    this.status.textContent = '';
    this.seek.disabled = this.buttons.hidden = true;
    this.mute.setAttribute('aria-pressed', 'false');
    this.#show(0);
    this.#state();
  }

  #state() {
    this.toggleAttribute('data-playing', this.#playing);
    this.button.setAttribute('aria-label', `${this.#playing ? 'Pause' : 'Play'} ${this.name}`);
    cancelAnimationFrame(this.#frame);
    if (this.#playing) this.#paint();
  }

  #paint = () => {
    if (!this.#playing) return;
    this.#frame = requestAnimationFrame(this.#paint);
    if (performance.now() > this.#held) this.#show(this.#player.getCurrentTime() || 0);
  };

  #show(time) {
    this.style.setProperty('--position', String(Math.min(1, time / this.duration)));
    this.seek.value = String(time);
    const text = `${clock(time)} / ${clock(this.duration)}`;
    if (this.time.textContent === text) return;
    this.time.textContent = text;
    this.seek.setAttribute('aria-valuetext', `${clock(time)} of ${clock(this.duration)}`);
  }
}
customElements.define('site-video', SiteVideo);
