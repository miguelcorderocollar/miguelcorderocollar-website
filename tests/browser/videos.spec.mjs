import { test, expect } from '@playwright/test';

// A small stand-in for YouTube's player API, so the test needs no network.
const api = `window.YT = { PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 }, Player: class {
  constructor(place, options) {
    this.time = 0; this.events = options.events; this.frame = document.createElement('iframe'); place.replaceWith(this.frame);
    (window.players ??= []).push(this);
    setTimeout(() => { this.events.onReady(); this.playVideo(); });
  }
  state(data) { this.events.onStateChange({ data }); }
  playVideo() { this.state(1); } pauseVideo() { this.state(2); }
  seekTo(time) { this.time = time; } getCurrentTime() { return this.time; }
  mute() { this.muted = true; } unMute() { this.muted = false; }
  getIframe() { return this.frame; } destroy() { this.frame.remove(); }
} }; window.onYouTubeIframeAPIReady();`;

test('a video asks nothing of YouTube until play, opens large, and stops when its dialog closes', async ({ page }) => {
  const asked = [];
  await page.route(/youtube|ytimg/, route => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/javascript', body: api }); });
  await page.goto('/videos/');
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);

  const dialog = page.locator('#video-dialog'), video = dialog.locator('site-video'), cover = page.locator('#norte .video-open');
  await cover.click();
  await expect(video).toHaveAttribute('data-playing', '');
  await expect(dialog.getByRole('heading')).toContainText('Norte');
  await expect(video.locator('.video-cover')).toBeHidden();
  await video.getByRole('slider').press('ArrowRight');
  await expect(video.locator('.mcc-player-time')).toContainText('0:01 /');
  await video.getByRole('button', { name: 'Mute' }).click();
  expect(await page.evaluate(() => window.players[0].muted)).toBe(true);
  await page.evaluate(() => window.players[0].state(0));
  await expect(video.locator('.video-cover'), 'The cover returns at the end').toBeVisible();
  await expect(video.locator('iframe')).toHaveCount(0);

  await video.getByRole('button', { name: /^Play/ }).click();
  await expect(video.locator('iframe')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(cover).toBeFocused();
});

test('tabs show one kind of video, search looks through all, and Info opens its words and links', async ({ page }) => {
  await page.goto('/videos/');
  const shown = page.locator('.video:visible'), others = kind => page.locator(`.video:not([data-category="${kind}"]):visible`);
  const projects = page.getByRole('button', { name: 'Projects', exact: true }), search = page.getByRole('searchbox');
  await expect(projects).toHaveAttribute('aria-pressed', 'true');
  await expect(shown).not.toHaveCount(0);
  await expect(others('projects')).toHaveCount(0);

  await search.fill('cancion izal');
  await expect(shown).toHaveCount(1);
  await expect(shown).toHaveAttribute('data-category', 'music-videos');
  await expect(projects).toHaveAttribute('aria-pressed', 'false');
  await search.fill('nothing like this');
  await expect(page.locator('.videos .empty-state')).toContainText('No videos match');

  await page.getByRole('button', { name: 'Niebla', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(others('niebla')).toHaveCount(0);
  await page.locator('#niebla-trailer [data-info]').click();
  const dialog = page.locator('#about-dialog');
  await expect(dialog.getByRole('heading')).toContainText('Niebla');
  await expect(dialog.getByRole('link', { name: 'Play for free' })).toBeVisible();
});

test('the same player works inside an article', async ({ page }) => {
  await page.route(/youtube/, route => route.fulfill({ contentType: 'text/javascript', body: api }));
  await page.goto('/blog/sample-post/');
  const video = page.locator('.article-prose site-video'), cover = video.locator('.video-cover');
  await video.scrollIntoViewIfNeeded();
  const [stage, picture] = [await video.locator('.video-stage').boundingBox(), await cover.locator('img').boundingBox()];
  expect(Math.abs(stage.width / stage.height - 16 / 9)).toBeLessThan(.02);
  expect(Math.abs(picture.y - stage.y), 'The cover fills the frame').toBeLessThanOrEqual(1);
  expect(Math.abs(picture.height - stage.height)).toBeLessThanOrEqual(2);
  await cover.click();
  await expect(video).toHaveAttribute('data-playing', '');
});

test('a link to one video opens its tab', async ({ page }) => {
  await page.goto('/videos/#copenhague');
  await expect(page.locator('#copenhague')).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Music videos' })).toHaveAttribute('aria-pressed', 'true');
});

test('a player that never answers gives way to a link', async ({ page }) => {
  await page.clock.install();
  await page.route(/youtube/, route => route.fulfill({ contentType: 'text/javascript', body: 'window.YT = { Player: class { destroy() {} } }; window.onYouTubeIframeAPIReady();' }));
  await page.goto('/blog/sample-post/');
  const video = page.locator('site-video').first();
  await video.locator('.video-cover').click();
  await expect(video.locator('.mcc-player-time')).toHaveText('Loading…');
  await page.clock.fastForward(16000);
  await expect(video.locator('.video-status').getByRole('link')).toBeVisible();
  await expect(video.locator('.mcc-player-time')).toContainText('0:00 /');
});

test('when YouTube cannot be reached the visitor gets a link', async ({ page }) => {
  await page.route(/youtube/, route => route.abort());
  await page.goto('/blog/sample-post/');
  await page.locator('.video-cover').first().click();
  await expect(page.locator('.video-status').first().getByRole('link')).toHaveAttribute('href', /youtu\.be/);
  await expect(page.locator('.video-cover').first()).toBeVisible();
});
