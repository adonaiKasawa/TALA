// Browser contract fixtures only. Money controls are tested on isolated PostgreSQL.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve("../docs/qa/point-11/web");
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
  const video = "21223344-1234-4234-8234-112233445566",
    operation = "31223344-1234-4234-8234-112233445566",
    destination = "41223344-1234-4234-8234-112233445566";
  let enabled = false,
    paid = false;
  const posts = [];
  const operations = [];
  await page.route("**/api/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname,
      method = request.method();
    let body = {},
      status = 200;
    if (path === "/api/session")
      body = {
        csrf: "fixture-csrf",
        identity: { id: "fixture", email: "test@example.test" },
        profile: {
          id: "fixture",
          displayName: "Compte de test",
          username: "test",
          bio: "",
          links: [],
          preferences: { languages: [], interests: [] },
        },
      };
    else if (path === "/api/billing/me")
      body = {
        enabled,
        checkout: enabled,
        payouts: enabled,
        finance: false,
        adFree: false,
        adFreeUntil: null,
        wallet: {
          totalMinor: "50000",
          availableMinor: "20000",
          pendingMinor: "20000",
          reservedMinor: "10000",
          heldMinor: "0",
        },
        operations,
        destinations: [
          { id: destination, maskedPhone: "243••••••001", state: "verified" },
        ],
      };
    else if (path === "/api/billing/videos/" + video)
      body = {
        exclusive: true,
        active: enabled,
        amountMinor: "1250",
        acquired: paid,
      };
    else if (method === "POST") {
      const data = request.postDataJSON();
      posts.push({ path, body: data });
      if (path === "/api/billing/payments") {
        body = {
          id: operation,
          reference: "TALA_FIXTURE",
          kind: data.kind,
          status: "pending",
          amountMinor: "1250",
          createdAt: new Date().toISOString(),
          maskedPhone: "243••••••000",
          direction: "outgoing",
        };
        operations.push(body);
      } else if (path.endsWith("/check")) {
        paid = true;
        operations[0].status = "paid";
        body = operations[0];
      } else if (path.endsWith("/quote"))
        body = {
          id: operation,
          amountMinor: "20000",
          maskedPhone: "243••••••001",
          contextHash: "a".repeat(64),
          status: "created",
        };
      else if (path === "/api/identity/step-up")
        body = { proof: "fixture-proof-not-real" };
      else if (path.endsWith("/request")) body = { status: "requested" };
      else {
        status = 404;
        body = { message: "Fixture non prévue" };
      }
    } else if (path.includes("notifications")) body = { items: [], unread: 0 };
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto(origin + "/compte?onglet=billing");
  await expect(
    page.getByText("Les paiements ne sont pas encore activés.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Souscrire un mois — 5 USD" }),
  ).toHaveCount(0);
  report.checks.push("Paiements désactivés : aucun checkout disponible.");
  enabled = true;
  await page.goto(origin + "/compte?onglet=billing&video=" + video);
  await expect(
    page.getByRole("heading", { name: "Vidéo exclusive", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Numéro Mobile Money", { exact: true })
    .fill("243810000000");
  await page.getByRole("button", { name: /Acheter —/ }).click();
  await expect(
    page.getByText("En attente de confirmation", { exact: true }).first(),
  ).toBeVisible();
  assert.equal(posts[0].body.amount, "12.50");
  assert.ok(posts[0].body.idempotencyKey);
  await page.getByRole("button", { name: "Vérifier", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Regarder", exact: true }),
  ).toBeVisible();
  report.checks.push(
    "Prix exclusif confirmé, clé idempotente, état en attente puis droit acquis.",
  );
  await page.getByLabel("Bénéficiaire vérifié").selectOption(destination);
  await page.getByRole("button", { name: "Préparer le retrait" }).click();
  await expect(page.getByRole("heading", { name: /Confirmer/ })).toBeVisible();
  await page.getByLabel("Code de votre application").fill("123456");
  await page
    .getByRole("button", { name: "Confirmer la demande de retrait" })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Retrait réservé." }),
  ).toBeVisible();
  assert.equal(
    posts.find((p) => p.path === "/api/identity/step-up").body.contextHash,
    "a".repeat(64),
  );
  assert.equal(
    posts.find((p) => p.path.endsWith("/request")).body.proof,
    "fixture-proof-not-real",
  );
  report.checks.push(
    "Retrait : bénéficiaire vérifié, devis figé et preuve MFA contextuelle.",
  );
  operations.push({
    id: "51223344-1234-4234-8234-112233445566",
    reference: "TALA_INCOMING",
    kind: "tip",
    status: "paid",
    amountMinor: "1000",
    netMinor: "700",
    commissionMinor: "300",
    direction: "incoming",
    createdAt: new Date().toISOString(),
  });
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(page.getByText(/Votre part :/)).toBeVisible();
  report.checks.push(
    "Revenus reçus : montant brut, part créateur et commission distincts.",
  );
  for (const width of [320, 360, 411, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({
      path: resolve(out, "billing-" + width + ".png"),
      fullPage: true,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    );
  }
  assert.deepEqual(errors, []);
  report.checks.push(
    "320/360/411/1440 px : aucun débordement horizontal ni erreur JavaScript.",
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
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report, null, 2));
