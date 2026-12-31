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

test('a video asks nothing of YouTube until play, then follows our controls and returns to its cover', async ({ page }) => {
  const asked = [];
  await page.route(/youtube|ytimg/, route => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/javascript', body: api }); });
  await page.goto('/videos/');
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);

  const first = page.locator('site-video').first(), second = page.locator('site-video').nth(1);
  await first.locator('.video-cover').click();
  await expect(first).toHaveAttribute('data-playing', '');
  await expect(first.locator('.video-cover')).toBeHidden();
  await first.getByRole('slider').press('ArrowRight');
  await expect(first.locator('.mcc-player-time')).toContainText('0:01 /');
  await first.getByRole('button', { name: 'Mute' }).click();
  expect(await page.evaluate(() => window.players[0].muted)).toBe(true);

  await second.getByRole('button', { name: /^Play/ }).click();
  await expect(second).toHaveAttribute('data-playing', '');
  await expect(first, 'Only one video plays at a time').not.toHaveAttribute('data-playing', '');

  await page.evaluate(() => window.players[1].state(0));
  await expect(second.locator('.video-cover')).toBeVisible();
  await expect(second.locator('iframe')).toHaveCount(0);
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

test('a player that never answers gives way to a link', async ({ page }) => {
  await page.clock.install();
  await page.route(/youtube/, route => route.fulfill({ contentType: 'text/javascript', body: 'window.YT = { Player: class { destroy() {} } }; window.onYouTubeIframeAPIReady();' }));
  await page.goto('/videos/');
  const video = page.locator('site-video').first();
  await video.locator('.video-cover').click();
  await expect(video.locator('.mcc-player-time')).toHaveText('Loading…');
  await page.clock.fastForward(16000);
  await expect(video.locator('.video-status').getByRole('link')).toBeVisible();
  await expect(video.locator('.mcc-player-time')).toContainText('0:00 /');
});

test('when YouTube cannot be reached the visitor gets a link', async ({ page }) => {
  await page.route(/youtube/, route => route.abort());
  await page.goto('/videos/');
  await page.locator('.video-cover').first().click();
  await expect(page.locator('.video-status').first().getByRole('link')).toHaveAttribute('href', /youtu\.be/);
  await expect(page.locator('.video-cover').first()).toBeVisible();
});
