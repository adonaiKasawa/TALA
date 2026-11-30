// UI contract fixtures. Authorization and durable counters use real PostgreSQL
// in api/test/creator.test.mjs; this script never writes business data.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve("../docs/qa/espace-createur/web");
await mkdir(out, { recursive: true });
const socket = createServer();
await new Promise((done) => socket.listen(0, "127.0.0.1", done));
const port = socket.address().port;
await new Promise((done) => socket.close(done));
const origin = "http://127.0.0.1:" + port;
const server = spawn(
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
server.stdout.resume();
let startupError = "";
server.stderr.on("data", (data) => (startupError += data));
let browser, page;
const report = {
  at: new Date().toISOString(),
  scope:
    "Navigateur réel, réponses API de contrat simulées, aucune donnée métier modifiée",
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
    if (attempt > 90 || server.exitCode !== null)
      throw Error("Web indisponible : " + startupError.slice(-500));
    await new Promise((done) => setTimeout(done, 500));
  }
  browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const id = "11223344-1234-4234-8234-112233445566";
  let videos = [
    {
      id,
      title: "Un regard sur Kinshasa",
      description: "Une histoire à partager.",
      kind: "long",
      status: "published",
      visibility: "public",
      createdAt: "2026-11-20T10:00:00Z",
      duration: 26,
      lifetimeViews: 49,
      periodViews: 7,
      watchSeconds: 35,
      thumbnail: null,
      size: 1024,
      uploadedBytes: 1024,
    },
    {
      id: "11223344-1234-4234-8234-112233445567",
      title: "Mon brouillon",
      description: "",
      kind: "short",
      status: "draft",
      visibility: "private",
      createdAt: "2026-11-20T10:01:00Z",
      duration: null,
      lifetimeViews: 0,
      periodViews: 0,
      watchSeconds: 0,
      thumbnail: null,
      size: 1024,
      uploadedBytes: 0,
    },
  ];
  let deletes = 0;
  const mutations = [];
  const total = { videos: 2, lifetimeViews: 49, views: 7, watchSeconds: 35 };
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method();
    let body = {};
    if (path === "/api/session")
      body = {
        csrf: "creator-contract",
        identity: { id: "qa", email: "qa@example.test" },
        profile: {
          id: "qa",
          username: "qa",
          displayName: "Compte de validation",
          links: [],
          preferences: { languages: [], interests: [] },
        },
      };
    else if (path.endsWith("/me/creator/overview")) {
      const days = Number(url.searchParams.get("days") || 28);
      body = {
        period: {
          days,
          start: new Date(Date.UTC(2026, 10, 20 - days + 1)).toISOString(),
          end: "2026-11-20T12:00:00Z",
          trackingStartedAt: "2026-11-20T10:00:00Z",
          timeZone: "UTC",
        },
        totals: { ...total, followers: 8, followersGained: 2 },
        formats: {
          short: {
            ...total,
            views: 0,
            watchSeconds: 0,
            lifetimeViews: 0,
            videos: 1,
          },
          long: { ...total, videos: 1 },
        },
        statuses: {
          drafts: 1,
          processing: 0,
          ready: 0,
          published: 1,
          failed: 0,
        },
        series: Array.from({ length: days }, (_, index) => ({
          day: new Date(Date.UTC(2026, 10, 20 - days + 1 + index))
            .toISOString()
            .slice(0, 10),
          views: index === days - 1 ? 7 : 0,
          watchSeconds: index === days - 1 ? 35 : 0,
        })),
        monetization: { available: false },
        moderation: { available: false },
      };
    } else if (path.endsWith("/me/creator/videos")) {
      const q = (url.searchParams.get("q") || "").toLowerCase(),
        status = url.searchParams.get("status"),
        kind = url.searchParams.get("kind");
      const rows = videos.filter(
        (video) =>
          (!q || video.title.toLowerCase().includes(q)) &&
          (!status ||
            status === "all" ||
            (status === "drafts"
              ? video.status === "draft"
              : video.status === status)) &&
          (!kind || kind === "all" || video.kind === kind)
      );
      body = { items: rows, total: rows.length, nextCursor: null };
    } else if (path.startsWith("/api/videos/")) {
      mutations.push({ path, method });
      const target = videos.find(
        (video) => video.id === path.split("/").at(-1)
      );
      if (method === "PATCH") {
        Object.assign(target, request.postDataJSON());
        body = target;
      } else if (method === "DELETE") {
        deletes++;
        videos = videos.filter((video) => video !== target);
        body = { deleted: true };
      }
    } else if (path.endsWith("/notifications"))
      body = { items: [], unread: 0, nextCursor: null };
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto(origin + "/compte?onglet=creator");
  await expect(
    page.getByText("Un regard sur Kinshasa", { exact: true })
  ).toBeVisible();
  await expect(
    page.locator(".creator-metrics").getByText("7", { exact: true })
  ).toBeVisible();
  await expect(
    page.getByText("La monétisation n’est pas encore activée.", {
      exact: false,
    })
  ).toBeVisible();
  await page.getByRole("button", { name: "7 jours", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "7 jours", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".creator-chart>span")).toHaveCount(7);
  for (const width of [320, 360, 411, 768, 1440]) {
    await page.setViewportSize({ width, height: width > 500 ? 1000 : 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      ),
      "Sans débordement à " + width
    );
    const geometry = await page.evaluate(() => {
      const rail = document
        .querySelector(".tala-navigation")
        .getBoundingClientRect();
      const main = document
        .querySelector(".workspace-main")
        .getBoundingClientRect();
      return {
        railWidth: rail.width,
        railTop: rail.top,
        railHeight: rail.height,
        mainLeft: main.left,
      };
    });
    if (width > 700) {
      assert.ok(
        geometry.railWidth < 260,
        "Navigation latérale bornée à " +
          width +
          " : " +
          JSON.stringify(geometry)
      );
      assert.ok(
        geometry.mainLeft >= geometry.railWidth,
        "Contenu hors navigation à " + width
      );
    } else {
      assert.ok(
        geometry.railHeight < 100 && geometry.railTop > 700,
        "Navigation inférieure à " + width
      );
    }
    const name = "dashboard-" + width + ".png";
    await page.screenshot({ path: resolve(out, name) });
    report.screenshots.push(name);
  }
  report.checks.push(
    "Statistiques, formats, période et états financiers inactifs ; largeurs 320/360/411/768/1440"
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByRole("group", { name: "État des vidéos" })
    .getByRole("button", { name: "Brouillons", exact: false })
    .click();
  await expect(page.getByText("Mon brouillon", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Un regard sur Kinshasa", { exact: true })
  ).toHaveCount(0);
  await page
    .getByRole("group", { name: "État des vidéos" })
    .getByRole("button", { name: "Tout", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Modifier « Un regard sur Kinshasa »",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Titre de la vidéo", { exact: true })
    .fill("Un regard corrigé");
  await page.getByLabel("Visibilité", { exact: true }).selectOption("private");
  await page
    .getByRole("button", { name: "Enregistrer les informations", exact: true })
    .click();
  await expect(
    page.locator(".creator-video-copy h4", { hasText: "Un regard corrigé" })
  ).toBeVisible();
  await page.getByLabel("Titre", { exact: true }).fill("corrigé");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.getByText("Mon brouillon", { exact: true })).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Supprimer « Un regard corrigé »",
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  assert.equal(deletes, 0);
  await page
    .getByRole("button", {
      name: "Supprimer « Un regard corrigé »",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Confirmer la suppression", exact: true })
    .click();
  await expect(
    page.getByText("Aucun contenu dans cette sélection.", { exact: true })
  ).toBeVisible();
  assert.equal(deletes, 1);
  assert.ok(mutations.some((value) => value.method === "PATCH"));
  assert.ok(
    !mutations.some(
      (value) => value.method === "POST" || value.path.endsWith("/publish")
    )
  );
  assert.deepEqual(errors, []);
  report.checks.push(
    "Filtre des brouillons, modification des informations, recherche, suppression annulée puis confirmée ; aucun appel de publication"
  );
  report.passed = true;
} finally {
  if (page && !report.passed)
    await page
      .screenshot({ path: resolve(out, "last-attempt.png"), fullPage: true })
      .catch(() => {});
  await browser?.close();
  server.kill();
  await writeFile(
    resolve(out, "results.json"),
    JSON.stringify(report, null, 2) + "\n"
  );
}
console.log(JSON.stringify(report, null, 2));
