// Browser contract fixtures only. Money controls are tested on isolated PostgreSQL.
import { chromium, expect } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve("../docs/qa/ux-refonte-20261207/web-hubs");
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
  {
    env: { ...process.env, NEXT_DIST_DIR: ".next-billing-build" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
server.stdout.resume();
server.stderr.resume();
let browser, page;
const report = {
  at: new Date().toISOString(),
  scope:
    "Navigateur réel avec réponses API simulées ; aucune transaction réelle.",
  checks: [],
  passed: false,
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
      throw Error("Serveur indisponible");
    await new Promise((done) => setTimeout(done, 500));
  }
  browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  page = await browser.newPage({ viewport: { width: 411, height: 900 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const id = "21223344-1234-4234-8234-112233445566";
  const calls = [];
  let failSearch = false;
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname;
    calls.push(url.pathname + url.search);
    let body = {};
    let status = 200;
    if (path === "/api/session")
      body = {
        csrf: "qa",
        identity: { id: "me", email: "qa@example.test" },
        profile: {
          id: "me",
          username: "qa",
          displayName: "QA",
          bio: "",
          links: [],
          preferences: { interests: [], languages: [] },
        },
      };
    else if (path.endsWith("/inbox-overview"))
      body = {
        messagesUnread: 1,
        activitiesUnread: 1,
        totalUnread: 2,
        requests: 1,
      };
    else if (path.endsWith("/conversations"))
      body = {
        items: [
          {
            id,
            peer: { username: "nadia", displayName: "Nadia" },
            unread: 1,
            status: "accepted",
            last: { text: "Bonjour TALA", createdAt: "2026-12-07T10:00:00Z" },
          },
          {
            id: "request",
            peer: { username: "paul", displayName: "Paul" },
            unread: 0,
            incomingRequest: true,
            status: "pending",
            last: null,
          },
        ],
      };
    else if (path.endsWith("/conversations/" + id + "/messages"))
      body = {
        me: "me",
        peer: { username: "nadia", displayName: "Nadia" },
        items: [
          {
            id: "message",
            senderId: "nadia",
            text: "Bonjour TALA",
            createdAt: "2026-12-07T10:00:00Z",
          },
        ],
        nextCursor: null,
        status: "accepted",
        canSend: true,
      };
    else if (path.endsWith("/notification-settings"))
      body = {
        items: [{ kind: "likes", inApp: true, push: false }],
        push: { web: false, fcm: false },
      };
    else if (path.endsWith("/notifications"))
      body = {
        items: [
          {
            id,
            kind: "likes",
            action: "like",
            readAt: null,
            createdAt: "2026-12-07T10:00:00Z",
            actor: { username: "nadia", displayName: "Nadia" },
            video: { id, title: "Création", kind: "short" },
          },
        ],
        unread: 1,
        nextCursor: null,
      };
    else if (path.endsWith("/thumbnail")) body = { thumbnail: null };
    else if (path.endsWith("/search")) {
      if (failSearch) {
        body = { message: "Recherche indisponible pour validation" };
        status = 503;
      } else
        body = {
          videos: [],
          creators: [{ username: "nadia", displayName: "Nadia" }],
          hashtags: ["culture"],
          sounds: [{ id, label: "Rythme" }],
        };
    } else if (path.endsWith("/discover/trends"))
      body = { videos: [], hashtags: [{ tag: "culture", viewers: 42 }] };
    else if (path.endsWith("/discover/challenges")) body = [];
    else if (path.endsWith("/creator-suggestions"))
      body = { items: [{ username: "nadia", displayName: "Nadia" }] };
    else if (path.endsWith("/discover") || path.endsWith("/feed"))
      body = {
        items: [
          { id, title: "Création de validation", views: 120, duration: 42 },
        ],
        nextCursor: null,
      };
    await route.fulfill({ status, json: body });
  });
  await page.goto(origin + "/recherche");
  await expect(
    page.getByRole("heading", { name: "Explorer", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "culture 42 spectateurs" }),
  ).toBeVisible();
  await page.screenshot({
    path: resolve(out, "explorer-discovery.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("combobox", { name: "Rechercher sur TALA" })
    .fill("culture");
  await expect(page.getByText(/résultats? pour/)).toBeVisible();
  await page.screenshot({
    path: resolve(out, "explorer-results.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Filtres de recherche" }).click();
  await page.getByLabel("Pays").fill("CD");
  await expect
    .poll(() =>
      calls.some((p) => p.includes("/search?") && p.includes("country=CD")),
    )
    .toBeTruthy();
  await page.getByRole("button", { name: "Sons", exact: true }).click();
  await page.getByRole("button", { name: /Rythme/ }).click();
  await expect
    .poll(() => calls.some((p) => p.includes("/feed?") && p.includes("sound=")))
    .toBeTruthy();
  report.checks.push(
    "Explorer : recherche réelle, filtres pays et navigation par son vers feed",
  );
  failSearch = true;
  await page
    .getByRole("combobox", { name: "Rechercher sur TALA" })
    .fill("erreur");
  await expect(
    page.getByText("Recherche indisponible pour validation"),
  ).toBeVisible();
  failSearch = false;
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  await expect(page.getByText(/résultats? pour/)).toBeVisible();
  await page.getByRole("button", { name: "Lancer la recherche" }).click();
  await page
    .getByRole("button", { name: "Effacer la recherche", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "erreur", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Effacer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "erreur", exact: true }),
  ).toHaveCount(0);
  report.checks.push(
    "Explorer : erreur récupérable et historique local effaçable",
  );
  for (const width of [320, 360, 411, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(600);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Explorer overflow " + width,
    );
    await page.screenshot({
      path: resolve(out, "explorer-" + width + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  }
  await page.goto(origin + "/compte?onglet=inbox");
  await expect(
    page.getByRole("heading", { name: "Activités", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Nadia.*Bonjour TALA/ }).click();
  await expect(
    page.getByRole("textbox", { name: "Votre message" }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Votre message" })
    .fill("Brouillon conservé");
  await page.screenshot({
    path: resolve(out, "inbox-conversation.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("navigation", { name: "Contenu de la réception" })
    .getByRole("button", { name: /Activités/ })
    .click();
  await page
    .getByRole("navigation", { name: "Contenu de la réception" })
    .getByRole("button", { name: /Messages/ })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Votre message" }),
  ).toHaveValue("Brouillon conservé");
  await page
    .getByRole("navigation", { name: "Contenu de la réception" })
    .getByRole("button", { name: /Tout/ })
    .click();
  await page.getByRole("searchbox", { name: /Rechercher/ }).fill("Nadia");
  await expect
    .poll(() => calls.some((p) => p.includes("conversations?q=Nadia")))
    .toBeTruthy();
  await expect
    .poll(() => calls.some((p) => p.includes("notifications?q=Nadia")))
    .toBeTruthy();
  await page.getByLabel("Filtrer les activités").selectOption("likes");
  await expect
    .poll(() => calls.some((p) => p.includes("kind=likes")))
    .toBeTruthy();
  await page.getByLabel("Non lus uniquement").check();
  await expect
    .poll(() =>
      calls.some(
        (p) => p.includes("conversations?") && p.includes("unreadOnly=true"),
      ),
    )
    .toBeTruthy();
  report.checks.push(
    "Réception : recherche transversale serveur, catégories réactions et non-lus",
  );
  for (const width of [320, 360, 411, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(600);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Inbox overflow " + width,
    );
    if (width === 1440) {
      report.layout = await page.evaluate(() => {
        const els = [
          document.querySelector(".workspace"),
          document.querySelector("aside"),
          document.querySelector(".workspace-main"),
        ];
        return els.map((el) => {
          const c = getComputedStyle(el),
            r = el.getBoundingClientRect();
          return {
            class: el.className,
            rect: { x: r.x, width: r.width },
            width: c.width,
            minWidth: c.minWidth,
            position: c.position,
            display: c.display,
            paddingLeft: c.paddingLeft,
            gridTemplateColumns: c.gridTemplateColumns,
            navigationWidth: c.getPropertyValue("--navigation-width"),
          };
        });
      });
      assert(report.layout[1].rect.width <= 280, "Rail desktop trop large");
      assert(report.layout[2].rect.x >= report.layout[1].rect.width, "Contenu masqué par le rail");
    }
    await page.screenshot({
      path: resolve(out, "inbox-" + width + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  }
  await page.getByRole("button", { name: "Préférences", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Préférences de notifications" }),
  ).toBeVisible();
  await page.screenshot({
    path: resolve(out, "inbox-preferences.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Préférences", exact: true }).click();
  await page
    .getByRole("button", { name: "1 demande de message", exact: true })
    .click();
  await expect(page.getByLabel("Non lus uniquement")).not.toBeChecked();
  await expect(page.getByRole("button", { name: /Paul/ })).toBeVisible();
  report.checks.push(
    "Demandes : raccourci ouvre le dossier réel ; préférences notifications accessibles",
  );
  await page.context().setOffline(true);
  await expect(page.getByText(/Vous êtes hors connexion/)).toBeVisible();
  await page.context().setOffline(false);
  report.checks.push(
    "Hors connexion et absence de débordement : 320, 360, 411, 1440 px",
  );
  assert.deepEqual(errors, []);
  report.passed = true;
} catch (error) {
  await page
    ?.screenshot({
      path: resolve(out, "failure.png"),
      fullPage: true,
      animations: "disabled",
    })
    .catch(() => {});
  report.error = String(error.stack || error);
  process.exitCode = 1;
  console.error(error);
} finally {
  await writeFile(resolve(out, "report.json"), JSON.stringify(report, null, 2));
  await Promise.race([
    browser?.close(),
    new Promise((done) => setTimeout(done, 5000)),
  ]);
  if (process.platform === "win32")
    spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore",
      timeout: 5000,
    });
  else server.kill();
  server.stdout.destroy();
  server.stderr.destroy();
  server.unref();
  process.exit(process.exitCode || 0);
}
