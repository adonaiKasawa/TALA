import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, expect } from '@playwright/test';

const origin = process.env.TALA_QA_ORIGIN;
if (!origin || !['127.0.0.1', 'localhost'].includes(new URL(origin).hostname)) {
  throw new Error('Indiquez une instance locale via TALA_QA_ORIGIN.');
}
const executablePath = process.env.BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const output = resolve('.local/overhaul-after');
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath, headless: true });
let zoomContext;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    window.talaMetrics = { longTasks: [], layoutShift: 0 };
    if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) window.talaMetrics.longTasks.push(entry.duration);
      }).observe({ type: 'longtask', buffered: true });
    }
    if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.talaMetrics.layoutShift += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    }
  });
  const response = await page.request.get(origin + '/api/community/feed?kind=short');
  assert.equal(response.status(), 200, 'Une API locale avec des vidéos publiques est nécessaire.');
  const { items } = await response.json();
  assert.ok(items.length, 'Aucune vidéo publique disponible pour la QA.');
  const id = items[0].id;
  const detail = `${origin}/regarder/${id}`;
  await page.goto(origin);
  await expect(page.locator('.feed-card').first()).toBeVisible();
  await page.screenshot({ path: resolve(output, 'feed-desktop.png') });

  const collapse = page.getByRole('button', { name: 'Réduire la navigation', exact: true });
  await collapse.click();
  const rail = page.locator('.tala-navigation');
  const railMotion = await rail.evaluate(element => getComputedStyle(element).transitionDuration);
  await expect.poll(async () => Math.round((await rail.boundingBox()).width)).toBe(84);
  await page.getByRole('button', { name: 'Développer la navigation', exact: true }).click();
  await expect.poll(async () => Math.round((await rail.boundingBox()).width)).toBe(228);

  await page.goto(detail);
  const card = page.locator('.watch-card');
  await expect(card).toBeVisible();
  await expect.poll(() => card.locator('video').evaluate(video => video.readyState)).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: resolve(output, 'detail-desktop.png') });
  const options = page.locator('.social-actions-inline').getByRole('button', { name: 'Options', exact: true });
  await options.click();
  const menu = page.locator('.social-actions-inline .feed-more');
  await expect(menu).toBeVisible();
  const menuMotion = await menu.evaluate(element => getComputedStyle(element).animationDuration);
  await menu.getByRole('link', { name: 'Lien de lecture' }).press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(options).toBeFocused();
  await options.click();
  await page.locator('.watch-metadata h1').click();
  await expect(menu).toHaveCount(0);
  await card.getByRole('button', { name: 'Plein écran', exact: true }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);

  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: width <= 430 ? 568 : 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Débordement du détail à ${width}px`);
    const button = card.getByRole('button', { name: 'Plein écran', exact: true });
    await expect(button).toBeInViewport();
  }
  console.log('Détail, menus, plein écran et dix largeurs validés.');
  await page.setViewportSize({ width: 390, height: 844 });
  await card.getByRole('button', { name: 'Commentaires', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Commentaires', exact: true });
  await expect(sheet).toBeVisible();
  const sheetMotion = await sheet.evaluate(element => getComputedStyle(element).animationDuration);
  await page.screenshot({ path: resolve(output, 'comments-mobile.png') });
  await sheet.getByRole('button', { name: 'Fermer les commentaires', exact: true }).press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Commentaires', exact: true })).toBeFocused();
  const metrics = await page.evaluate(() => window.talaMetrics);
  console.log('Feuille mobile et retour du focus validés.');

  await page.goto(origin + '/regarder/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: 'Cette vidéo ne peut pas s’ouvrir' })).toBeVisible();
  await page.goto(origin + '/recherche');
  const search = page.getByLabel('Créateurs, vidéos et hashtags', { exact: true });
  const searchEndpoint = '**/api/community/search?*';
  await page.route(searchEndpoint, route => route.fulfill({ status: 503, json: { message: 'Service temporairement indisponible.' } }));
  await search.fill(items[0].title.slice(0, 12));
  await expect(page.locator('.search-page').getByRole('alert')).toContainText('Service temporairement indisponible.');
  await page.unroute(searchEndpoint);
  await page.getByRole('button', { name: 'Réessayer la recherche' }).click();
  await expect(page.locator('.profile-video-tile').first()).toBeVisible();
  await page.screenshot({ path: resolve(output, 'search-mobile.png') });
  console.log('Vidéo indisponible et reprise de recherche validées.');

  await page.setViewportSize({ width: 1024, height: 568 });
  const playbackEndpoint = `**/api/watch/${id}`;
  const socialEndpoint = `**/api/community/videos/${id}/social`;
  await page.route(playbackEndpoint, async route => {
    const response = await route.fetch();
    const value = await response.json();
    await delay(600);
    const description = 'La conversation continue sur TALA. '.repeat(100) + '#tala';
    await route.fulfill({ response, json: { ...value, video: { ...value.video, description } } });
  });
  await page.route(socialEndpoint, async route => {
    const response = await route.fetch();
    const value = await response.json();
    const username = 'a'.repeat(30);
    await route.fulfill({ response, json: { ...value, creator: { ...value.creator, username } } });
  });
  await page.goto(detail);
  await expect(page.getByText('Ouverture de la vidéo…', { exact: true })).toBeVisible();
  const metadata = page.locator('.watch-metadata');
  await expect(metadata.locator('.context-author')).toContainText('@' + 'a'.repeat(30));
  assert.ok(await metadata.evaluate(element => element.querySelector('h1').getBoundingClientRect().bottom <= element.getBoundingClientRect().bottom), 'Le titre reste visible à faible hauteur.');
  await expect.poll(() => metadata.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(page.locator('.watch-comments .comments-list')).toBeVisible();
  await expect.poll(() => page.locator('.watch-card video').evaluate(video => video.readyState)).toBeGreaterThanOrEqual(2);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: resolve(output, 'detail-description-longue.png') });
  await page.unrouteAll({ behavior: 'wait' });
  console.log('Chargement, description longue et pseudonyme de 30 caractères validés.');

  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${origin}/profil/${encodeURIComponent(items[0].creator.username)}`);
  const grid = page.locator('.profile-video-grid');
  await expect(grid.locator('.profile-video-tile').first()).toBeVisible();
  assert.equal(await grid.evaluate(element => getComputedStyle(element).display), 'grid');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Débordement du profil direct à 320 px.');
  await page.screenshot({ path: resolve(output, 'profil-mobile-direct.png'), fullPage: true });
  console.log('Profil public ouvert directement à 320 px validé.');

  const profile = mkdtempSync(resolve('.local/qa-zoom-'));
  const defaultProfile = resolve(profile, 'Default');
  mkdirSync(defaultProfile);
  writeFileSync(resolve(defaultProfile, 'Preferences'), JSON.stringify({
    partition: { default_zoom_level: { x: Math.log(2) / Math.log(1.2) } },
  }));
  zoomContext = await chromium.launchPersistentContext(profile, {
    executablePath, headless: true, viewport: null, reducedMotion: 'reduce',
    args: ['--window-size=1440,1000', '--force-device-scale-factor=1'],
  });
  const zoom = zoomContext.pages()[0];
  await zoom.goto(detail);
  await expect(zoom.locator('.watch-card')).toBeVisible();
  await expect(zoom.locator('.watch-card').getByRole('button', { name: 'Plein écran', exact: true })).toBeInViewport();
  const zoomMetrics = await zoom.evaluate(() => ({
    devicePixelRatio, innerWidth, outerWidth, scrollWidth: document.documentElement.scrollWidth,
    transition: getComputedStyle(document.querySelector('.tala-navigation')).transitionDuration,
  }));
  assert.ok(Math.abs(zoomMetrics.devicePixelRatio - 2) < 0.02, 'Le zoom natif à 200 % doit être actif.');
  assert.ok(zoomMetrics.scrollWidth <= zoomMetrics.innerWidth, 'Débordement avec zoom à 200 %.');
  assert.equal(zoomMetrics.transition, '0s');
  const cdp = await zoomContext.newCDPSession(zoom);
  const capture = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(resolve(output, 'detail-zoom-200.png'), Buffer.from(capture.data, 'base64'));
  console.log(JSON.stringify({ railMotion, menuMotion, sheetMotion, zoomMetrics, metrics }));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await zoomContext?.close();
  await browser.close();
}
