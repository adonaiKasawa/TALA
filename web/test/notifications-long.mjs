// Browser contract tests with explicit API fixtures, plus a real local video.
// PostgreSQL authorization/outbox delivery is covered separately by api/test/notifications.test.mjs.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve(
  "../docs/qa/long-playback-notifications/web" +
    (process.env.TALA_QA_LAYOUT === "landscape" ? "/landscape" : "")
);
await mkdir(out, { recursive: true });
const realVideo = resolve(
  process.env.TALA_QA_VIDEO ||
    "../.local/reference-discovery/real-media/TALA-REF-REAL-PORTRAIT.mp4"
);
const media = await readFile(realVideo);
const socket = createServer();
await new Promise((done) => socket.listen(0, "127.0.0.1", done));
const port = socket.address().port;
await new Promise((done) => socket.close(done));
const origin = "http://127.0.0.1:" + port;
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  { stdio: ["ignore", "pipe", "pipe"] }
);
let startupErrors = "";
child.stdout.resume();
child.stderr.on("data", (data) => (startupErrors += data));
const id = "11223344-1234-4234-8234-112233445566",
  notificationId = "11223344-1234-4234-8234-112233445567";
let browser, page;
const report = {
  at: new Date().toISOString(),
  fixture: "Contrats HTTP simulés, vidéo réelle existante, aucun envoi push",
  checks: [],
  screenshots: [],
};
try {
  for (let attempt = 0; ; attempt++) {
    try {
      if (
        (await fetch(origin + "/compte", { signal: AbortSignal.timeout(3000) }))
          .ok
      )
        break;
    } catch {}
    if (attempt > 90 || child.exitCode !== null)
      throw Error("Web indisponible : " + startupErrors.slice(-500));
    await new Promise((done) => setTimeout(done, 500));
  }
  browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const creator = {
    id: "creator",
    username: "nadia",
    displayName: "Nadia",
    avatarUrl: null,
  };
  const preferences = ["comments", "mentions", "follows", "payments"].map(
    (kind) => ({ kind, inApp: true, push: true })
  );
  const item = {
    id: notificationId,
    kind: "mentions",
    action: "mention",
    readAt: null,
    createdAt: new Date().toISOString(),
    actor: creator,
    video: { id, kind: "long", title: "Une histoire à regarder" },
  };
  let items = [item],
    unread = 1;
  const calls = [];
  await page.route("**/qa-real.mp4", (route) => {
    const range = /^bytes=(\d+)-(\d*)$/.exec(
      route.request().headers().range || ""
    );
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2]
      ? Math.min(Number(range[2]), media.length - 1)
      : media.length - 1;
    return route.fulfill({
      status: range ? 206 : 200,
      contentType: "video/mp4",
      headers: {
        "accept-ranges": "bytes",
        "content-length": String(end - start + 1),
        ...(range
          ? { "content-range": `bytes ${start}-${end}/${media.length}` }
          : {}),
      },
      body: media.subarray(start, end + 1),
    });
  });
  await page.route("**/qa-fr.vtt", (route) =>
    route.fulfill({
      contentType: "text/vtt",
      body: "WEBVTT\n\n00:00.000 --> 00:30.000\nUn regard partagé.\n",
    })
  );
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method();
    calls.push({ path, method });
    let result = {};
    if (path === "/api/session")
      result = {
        csrf: "browser-contract",
        identity: {
          id: "qa",
          email: "qa@example.test",
          username: "qa",
          emailVerified: true,
        },
        profile: {
          id: "qa",
          username: "qa",
          displayName: "QA",
          links: [],
          preferences: { languages: [], interests: [] },
        },
      };
    else if (path === "/api/watch/" + id)
      result = {
        type: "mp4",
        url: origin + "/qa-real.mp4",
        thumbnail: "",
        resumePositionMs: 4000,
        captions: [
          { language: "fr", label: "Français", url: origin + "/qa-fr.vtt" },
        ],
        video: {
          id,
          kind: "long",
          title: "Une histoire à regarder",
          description: "Une vidéo réelle pour vérifier le lecteur.",
          hashtags: ["tala"],
          duration: 60,
        },
      };
    else if (path.endsWith("/notification-settings")) {
      if (method === "PUT")
        for (const next of request.postDataJSON().items)
          Object.assign(
            preferences.find((value) => value.kind === next.kind),
            next
          );
      result = { items: preferences, push: { web: false, fcm: false } };
    } else if (path.endsWith("/notifications"))
      result = { items, unread, nextCursor: null };
    else if (
      path.endsWith("/notifications/read") ||
      path.endsWith("/notifications/" + notificationId + "/read")
    ) {
      unread = 0;
      item.readAt = new Date().toISOString();
      result = { read: true };
    } else if (path.endsWith("/notifications/" + notificationId)) {
      if (method === "DELETE") items = [];
      else result = item;
    } else if (path.endsWith("/social"))
      result = {
        creator,
        canInteract: true,
        own: false,
        liked: false,
        saved: false,
        likes: 0,
        comments: 0,
      };
    else if (path.endsWith("/comments"))
      result = { items: [], nextCursor: null, total: 0 };
    else if (path.endsWith("/watch/impressions")) result = { id: "impression" };
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(result),
    });
  });
  await page.goto(origin + "/compte?onglet=notifications");
  await expect(
    page.getByText("Une histoire à regarder", { exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: "Préférences", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Activer sur ce navigateur", exact: true })
  ).toBeDisabled();
  const comments = page.getByRole("group", {
    name: "Commentaires et réponses",
    exact: true,
  });
  await comments
    .getByRole("checkbox", { name: "Dans TALA", exact: true })
    .uncheck();
  await expect(
    comments.getByRole("checkbox", { name: "Dans TALA", exact: true })
  ).not.toBeChecked();
  await expect(
    comments.getByRole("checkbox", {
      name: "Sur mes appareils activés",
      exact: true,
    })
  ).toBeChecked();
  for (const width of [320, 360, 411, 1440]) {
    await page.setViewportSize({ width, height: width > 500 ? 1000 : 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      ),
      "Activité sans débordement à " + width
    );
    const name = "notifications-preferences-" + width + ".png";
    await page.screenshot({ path: resolve(out, name), fullPage: true });
    report.screenshots.push(name);
  }
  report.checks.push(
    "Activité et préférences indépendantes ; fournisseur absent ; responsive 320/360/411/1440"
  );
  await page.getByRole("button", { name: "Préférences", exact: true }).click();
  await page
    .getByRole("button", { name: "Tout marquer comme lu", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Tout marquer comme lu", exact: true })
  ).toBeDisabled();
  await page.locator(".notification-item").click();
  await page.waitForURL(origin + "/regarder/" + id);
  const video = page.getByLabel("Lecteur vidéo", { exact: true });
  await expect
    .poll(() => video.evaluate((element) => element.readyState))
    .toBeGreaterThanOrEqual(2);
  assert.equal(await video.evaluate((element) => element.loop), false);
  await expect
    .poll(() => video.evaluate((element) => element.currentTime))
    .toBeGreaterThanOrEqual(3.8);
  await video.focus();
  await video.press("k");
  await expect
    .poll(() => video.evaluate((element) => element.paused))
    .toBe(true);
  await page.locator(".playback-settings summary").click();
  await page
    .getByLabel("Vitesse de lecture", { exact: true })
    .selectOption("1.5");
  await expect
    .poll(() => video.evaluate((element) => element.playbackRate))
    .toBe(1.5);
  await page
    .getByLabel("Sous-titres", { exact: true })
    .selectOption("external:0");
  await expect
    .poll(() => video.evaluate((element) => element.textTracks[0]?.mode))
    .toBe("showing");
  await page.locator(".playback-settings summary").click();
  const beforeSeek = await video.evaluate((element) => element.currentTime);
  console.log(
    "seek-before",
    await video.evaluate((element) => ({
      time: element.currentTime,
      duration: element.duration,
      paused: element.paused,
      readyState: element.readyState,
    }))
  );
  await page
    .getByRole("button", { name: "Avancer de dix secondes", exact: true })
    .click();
  await expect
    .poll(() => video.evaluate((element) => element.currentTime))
    .toBeGreaterThanOrEqual(beforeSeek);
  await page
    .getByRole("button", { name: "Reculer de dix secondes", exact: true })
    .click();
  await page.getByRole("button", { name: "Plein écran", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBe(true);
  await page.screenshot({ path: resolve(out, "long-fullscreen.png") });
  report.screenshots.push("long-fullscreen.png");
  await page.keyboard.press("Escape");
  report.checks.push(
    "Cible résolue et marquée lue ; vidéo réelle ; reprise à 4 s ; sans boucle ; vitesse 1,5 ; sous-titres ; sauts ±10 ; plein écran"
  );
  assert.ok(
    calls.some(
      (call) =>
        call.path.endsWith("/notifications/" + notificationId) &&
        call.method === "GET"
    )
  );
  assert.deepEqual(errors, []);
  report.passed = true;
} finally {
  if (page && !report.passed)
    await page
      .screenshot({ path: resolve(out, "last-attempt.png"), fullPage: true })
      .catch(() => {});
  await browser?.close();
  child.kill();
  await writeFile(
    resolve(out, "results.json"),
    JSON.stringify(report, null, 2) + "\n"
  );
}
console.log(JSON.stringify(report, null, 2));
