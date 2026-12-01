// Browser contract tests: no real messages, profiles or comments are written.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve("../docs/qa/points-9-10/web");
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
    env: { ...process.env, NEXT_DIST_DIR: ".next-points9-10-build" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  }
);
server.stdout.resume();
let startupError = "";
server.stderr.on("data", (chunk) => {
  startupError += chunk;
});
let browser, page;
const report = {
  at: new Date().toISOString(),
  scope:
    "Navigateur réel, API de contrat simulée. Permissions et transactions validées séparément sur PostgreSQL isolé.",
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
      throw Error("Serveur indisponible : " + startupError.slice(-500));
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
  page.on("pageerror", (failure) => errors.push(failure.message));
  const id = "11223344-1234-4234-8234-112233445566",
    videoId = "21223344-1234-4234-8234-112233445566",
    commentId = "31223344-1234-4234-8234-112233445566";
  let accepted = false,
    reads = 0,
    failedSend = true,
    deletes = 0,
    pinned = false,
    restricted = false,
    commentsRemoved = false;
  const posts = [],
    mutations = [], queries = [];
  const messages = [
    {
      id: "initial",
      text: "Bonjour TALA",
      senderId: "nadia",
      createdAt: "2026-11-30T12:00:00Z",
    },
  ];
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method();
    let body = {},
      status = 200;
    if (path === "/api/session")
      body = {
        csrf: "contract-only",
        identity: { id: "me", email: "qa@example.test" },
        profile: {
          id: "me",
          username: "qa",
          displayName: "Compte de validation",
          bio: "",
          links: [],
          preferences: { languages: [], interests: [] },
        },
      };
    else if (path.endsWith("/me/conversations"))
      body = {
        items: [
          {
            id,
            peer: { username: "nadia", displayName: "Nadia" },
            unread: accepted ? 0 : 1,
            incomingRequest: !accepted,
            status: accepted ? "accepted" : "pending",
            last: messages.at(-1),
          },
        ],
      };
    else if (path.endsWith("/request")) {
      accepted = req.postDataJSON().accept;
      body = { status: accepted ? "accepted" : "declined" };
    } else if (path.endsWith("/read")) {
      reads++;
      body = { read: true };
    } else if (path.endsWith("/messages")) {
      if (method === "POST") {
        const data = req.postDataJSON();
        posts.push(data);
        if (failedSend) {
          failedSend = false;
          status = 503;
          body = { message: "Connexion interrompue" };
        } else {
          messages.push({
            id: "shared",
            senderId: "me",
            text: data.text,
            createdAt: "2026-11-30T12:05:00Z",
            video: {
              available: true,
              id: videoId,
              title: "Un regard sur Kinshasa",
              kind: "short",
            },
          });
          body = messages.at(-1);
        }
      } else
        body = {
          me: "me",
          peer: { username: "nadia", displayName: "Nadia" },
          status: accepted ? "accepted" : "pending",
          incomingRequest: !accepted,
          canSend: accepted,
          items: messages,
          nextCursor: null,
        };
    } else if (path.endsWith("/feed") || path.endsWith("/search"))
      body = {
        items: [
          { id: videoId, title: "Un regard sur Kinshasa", kind: "short" },
        ],
        videos: [
          { id: videoId, title: "Un regard sur Kinshasa", kind: "short" },
        ],
        nextCursor: null,
      };
    else if (path.endsWith("/me/creator/comments")) {
      queries.push(url.searchParams.get('q') || '');
      body = {
        items:
          commentsRemoved ||
          (url.searchParams.get("filter") === "restricted" && !restricted)
            ? []
            : [
                {
                  id: commentId,
                  text: "Une question sur cette histoire",
                  pinned,
                  restricted,
                  own: false,
                  parentId: null,
                  createdAt: "2026-11-30T12:00:00Z",
                  replies: 1,
                  video: { id: videoId, title: "Mon histoire" },
                  author: { username: "nadia", displayName: "Nadia" },
                },
              ],
        nextCursor: null,
      };
    }
    else if (path.endsWith("/me/creator/comments/" + commentId)) {
      mutations.push({ method, path });
      if (method === "PUT") pinned = req.postDataJSON().pinned;
      if (method === "DELETE") {
        deletes++;
        commentsRemoved = true;
      }
    } else if (path.endsWith("/relations/restrict")) {
      restricted = method === "PUT";
      mutations.push({ method, path });
    } else if (path.endsWith("/me/creator/videos"))
      body = { items: [], total: 0, nextCursor: null };
    else if (path.endsWith("/me/creator/overview")) {
      const totals = { videos: 0, lifetimeViews: 0, views: 0, watchSeconds: 0 };
      body = {
        period: {
          start: "2026-11-03",
          end: "2026-11-30",
          trackingStartedAt: "2026-11-20",
        },
        totals: { ...totals, followers: 0, followersGained: 0 },
        formats: { short: totals, long: totals },
        statuses: {
          drafts: 0,
          processing: 0,
          ready: 0,
          published: 0,
          failed: 0,
        },
        series: [],
        monetization: { available: false },
        moderation: { available: false },
      };
    } else if (path.endsWith("/notifications"))
      body = { items: [], unread: 0, nextCursor: null };
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto(origin + "/compte?onglet=messages");
  await page.getByRole("button", { name: /^Demandes · 1$/ }).click();
  await page.locator(".space-person").filter({ hasText: "Nadia" }).click();
  await expect(
    page.getByRole("button", { name: "Accepter la demande" })
  ).toBeVisible();
  await expect(page.getByLabel("Votre message", { exact: true })).toHaveCount(
    0
  );
  assert.equal(reads, 0);
  await page.screenshot({ path: resolve(out, "01-request-411.png") });
  await page.getByRole("button", { name: "Accepter la demande" }).click();
  await expect(page.getByLabel("Votre message", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ajouter une vidéo" }).click();
  await page
    .getByRole("button", { name: "Joindre « Un regard sur Kinshasa »" })
    .click();
  await page
    .getByLabel("Votre message", { exact: true })
    .fill("À regarder ensemble");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator('.space-messages [role="alert"]')).toContainText(
    "Connexion interrompue"
  );
  await expect(page.getByLabel("Votre message", { exact: true })).toHaveValue(
    "À regarder ensemble"
  );
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Regarder « Un regard sur Kinshasa »" })
  ).toBeVisible();
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], posts[1]);
  await page.screenshot({ path: resolve(out, "02-shared-video-411.png") });
  report.checks.push(
    "Demande sans composer ni acquittement ; acceptation ; pièce vidéo ; erreur avec brouillon et clé de retry conservés ; carte après succès"
  );
  await page.goto(origin + "/compte?onglet=creator");
  await page.getByRole("button", { name: "Gérer les commentaires" }).click();
  await expect(
    page.getByText("Une question sur cette histoire", { exact: true })
  ).toBeVisible();
  await page.getByLabel('Rechercher un commentaire', { exact: true }).fill('question');
  await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await expect.poll(() => queries.at(-1)).toBe('question');
  await page.getByRole("button", { name: "Épingler", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Désépingler", exact: true })
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Restreindre cet auteur", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Retirer la restriction", exact: true })
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Auteurs restreints", exact: true })
    .click();
  for (const width of [320, 360, 411, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      page.getByText("Une question sur cette histoire", { exact: true })
    ).toBeVisible();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1
      ),
      "Débordement à " + width
    );
    await page.screenshot({
      path: resolve(out, "03-comments-" + width + ".png"),
    });
  }
  await page
    .getByRole("button", { name: "Supprimer le commentaire", exact: true })
    .click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  assert.equal(deletes, 0);
  await page
    .getByRole("button", { name: "Supprimer le commentaire", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(
    page.getByText("Aucun commentaire dans cette sélection.", { exact: true })
  ).toBeVisible();
  assert.equal(deletes, 1);
  assert.equal(mutations.filter((row) => row.method === "PUT").length, 2);
  assert.deepEqual(errors, []);
  report.checks.push(
    "Commentaires : épingle, restriction, filtre, annulation puis suppression ; responsive 320/360/411/1440 ; aucune erreur JavaScript"
  );
  report.passed = true;
} finally {
  if (page && !report.passed)
    await page
      .screenshot({ path: resolve(out, "last-attempt.png") })
      .catch(() => {});
  await browser?.close();
  server.kill();
  await writeFile(
    resolve(out, "results.json"),
    JSON.stringify(report, null, 2) + "\n"
  );
}
console.log(JSON.stringify(report, null, 2));
