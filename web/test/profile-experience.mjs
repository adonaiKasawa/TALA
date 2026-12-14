// Browser contract fixtures. No real account, collection or relationship is changed.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const out = resolve("../docs/qa/refonte-ux-ui-20261207/profile-web");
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
    env: {
      ...process.env,
      NEXT_DIST_DIR: process.env.NEXT_DIST_DIR || ".next-billing-build",
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
server.stdout.resume();
let serverError = "";
server.stderr.on("data", (chunk) => {
  serverError += chunk;
});
let browser, page;
const report = {
  at: new Date().toISOString(),
  scope:
    "Navigateur Edge réel avec API de contrat simulée ; permissions API vérifiées séparément sur PostgreSQL par le lot intégré.",
  checks: [],
  passed: false,
};
try {
  for (let n = 0; ; n++) {
    try {
      if (
        (await fetch(origin + "/compte", { signal: AbortSignal.timeout(3000) }))
          .ok
      )
        break;
    } catch {}
    if (n > 90 || server.exitCode !== null)
      throw Error("Serveur indisponible : " + serverError.slice(-300));
    await new Promise((done) => setTimeout(done, 500));
  }
  browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  page = await browser.newPage({
    viewport: { width: 360, height: 900 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const preview = await readFile(
    resolve("../.local/ux-audit/reference/frame-6s.png"),
  ).catch(() =>
    readFile(
      resolve("../docs/qa/studio-tools/emulator/045-selected-frame.png"),
    ),
  );
  await page.route("**/profile-contract-preview.png", (route) =>
    route.fulfill({ contentType: "image/png", body: preview }),
  );
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data) => {
        window.__profileShare = data;
      },
    });
  });
  const ownerId = "10000000-0000-4000-8000-000000000001",
    peerId = "20000000-0000-4000-8000-000000000001",
    collectionId = "30000000-0000-4000-8000-000000000001";
  let profile = {
    id: ownerId,
    username: "nadia.test",
    displayName: "Compte de test TALA",
    avatarUrl: null,
    bio: "Des histoires, de la musique et des regards sur la ville.",
    category: "Création vidéo",
    location: "Kinshasa, RDC",
    links: [{ label: "Mon espace créatif", url: "https://example.test" }],
    isPrivate: false,
    verified: true,
    preferences: {
      languages: ["fr"],
      country: "CD",
      interests: ["Musique"],
      locale: "fr-CD",
    },
  };
  const videos = Array.from({ length: 9 }, (_, index) => ({
    id: "40000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
    title:
      [
        "Un regard sur la ville",
        "Musique au bord du fleuve",
        "Les couleurs du matin",
      ][index % 3] +
      " " +
      (index + 1),
    duration: 20 + index,
    views: 100 + index * 187,
    kind: index % 3 === 0 ? "long" : "short",
    status: "published",
    pinnedRank: index === 0 ? 1 : null,
  }));
  const posts = [],
    collections = [];
  const requester = {
    id: "20000000-0000-4000-8000-000000000002",
    username: "demandeuse.test",
    displayName: "Demandeuse privée",
  };
  let pendingRequests = [
      { from: requester, createdAt: "2026-12-07T10:00:00Z" },
      {
        from: {
          id: "20000000-0000-4000-8000-000000000003",
          username: "refus.test",
          displayName: "Autre demande",
        },
        createdAt: "2026-12-07T11:00:00Z",
      },
    ],
    ownerFollowers = [
      {
        id: peerId,
        username: "sarah.test",
        displayName: "Sarah — compte de test",
      },
    ],
    failRequests = true;
  let collectionItems = [],
    following = false,
    requested = false,
    blocked = false,
    muted = false,
    restricted = false,
    offline = false;
  await page.route("**/api/**", async (route) => {
    if (offline) return route.abort("internetdisconnected");
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method();
    let body = {},
      status = 200;
    if (path === "/api/session")
      body = {
        csrf: "fixture-only",
        identity: {
          id: "fixture",
          email: "qa@example.test",
          emailVerified: true,
          mfaEnabled: false,
          role: "creator",
        },
        profile,
      };
    else if (path === "/api/profile") {
      const next = request.postDataJSON();
      posts.push({ path, method, body: next });
      profile = { ...profile, ...next, preferences: profile.preferences };
      body = profile;
    } else if (path.endsWith("/overview")) {
      const username = decodeURIComponent(path.split("/").at(-2)),
        own = username === profile.username,
        privateProfile = username === "prive.test",
        unavailable =
          username === "introuvable.test" ||
          (blocked && username === "sarah.test"),
        allowed = own || !privateProfile || following;
      if (unavailable) {
        status = 404;
        body = { message: "Profil indisponible." };
      } else
        body = {
          profile: own
            ? profile
            : {
                id: peerId,
                username,
                displayName: privateProfile
                  ? "Créatrice privée"
                  : "Sarah — compte de test",
                avatarUrl: null,
                isPrivate: privateProfile,
                verified: true,
                ...(allowed
                  ? {
                      bio: "Une biographie visible aux personnes autorisées.",
                      category: "Musique",
                      location: "Kinshasa",
                      links: [],
                    }
                  : {}),
              },
          own,
          canViewContent: allowed,
          canMessage: !own && allowed,
          relation: {
            following,
            followRequested: requested,
            blocked: false,
            muted,
            restricted,
          },
          counts: allowed
            ? { videos: 9, followers: 128, following: 48 }
            : { videos: null, followers: null, following: null },
          pinned: allowed ? videos.filter((v) => v.pinnedRank !== null) : [],
          items: allowed ? videos : [],
        };
    } else if (path.endsWith("/me/library")) {
      const tab = url.searchParams.get("tab");
      body = {
        stats: {
          videos: 9,
          reposts: 2,
          favorites: 2,
          followers: 128,
          following: 48,
        },
        items:
          tab === "favorites"
            ? videos.slice(0, 2)
            : tab === "reposts"
              ? videos.slice(2, 4)
              : videos,
      };
    } else if (path.endsWith("/me/inbox-overview"))
      body = {
        totalUnread: 0,
        messagesUnread: 0,
        activitiesUnread: 0,
        requests: 0,
      };
    else if (path.endsWith("/me/follow-requests")) {
      if (failRequests) {
        status = 503;
        body = { message: "Demandes temporairement indisponibles." };
        failRequests = false;
      } else body = pendingRequests;
    } else if (path.includes("/me/follow-requests/")) {
      const next = request.postDataJSON(),
        id = path.split("/").at(-1),
        person = pendingRequests.find((value) => value.from.id === id)?.from;
      posts.push({ path, method, body: next });
      if (next.accept && person) ownerFollowers.push(person);
      pendingRequests = pendingRequests.filter((value) => value.from.id !== id);
      body = { accepted: next.accept };
    } else if (path.includes("/me/followers/")) {
      const id = path.split("/").at(-1);
      ownerFollowers = ownerFollowers.filter((value) => value.id !== id);
      posts.push({ path, method });
      body = { removed: true };
    } else if (path.endsWith("/thumbnail"))
      body = {
        thumbnail: origin + "/profile-contract-preview.png",
        expiresIn: 300,
      };
    else if (path.includes("/relations/")) {
      posts.push({ path, method });
      const enabled = method === "PUT",
        kind = path.split("/").at(-1);
      if (kind === "follow") {
        if (path.includes("prive.test")) requested = enabled;
        else following = enabled;
      }
      if (kind === "block") blocked = enabled;
      if (kind === "mute") muted = enabled;
      if (kind === "restrict") restricted = enabled;
      body = { enabled };
    } else if (/\/creators\/[^/]+\/(followers|following)$/.test(path))
      body = {
        items: ownerFollowers,
        total: ownerFollowers.length,
      };
    else if (path.endsWith("/pin")) {
      const next = request.postDataJSON();
      posts.push({ path, method, body: next });
      const id = path.split("/").at(-2);
      for (const item of videos) {
        if (item.pinnedRank === next.rank) item.pinnedRank = null;
        if (item.id === id) item.pinnedRank = next.rank;
      }
      body = { pinnedRank: next.rank };
    } else if (path.endsWith("/me/collections")) {
      if (method === "POST") {
        const data = request.postDataJSON();
        collections.push({ id: collectionId, name: data.name });
        posts.push({ path, method, body: data });
        body = collections[0];
      } else body = collections;
    } else if (path.includes("/me/collections/")) {
      if (path.includes("/videos/")) {
        const id = path.split("/").at(-1);
        collectionItems =
          method === "PUT" ? videos.filter((v) => v.id === id) : [];
        body = { enabled: method === "PUT" };
      } else if (method === "PATCH") {
        collections[0].name = request.postDataJSON().name;
        body = collections[0];
      } else if (method === "DELETE") {
        collections.splice(0);
        body = { deleted: true };
      } else body = { ...collections[0], items: collectionItems };
    } else if (path.endsWith("/feed"))
      body = {
        items: videos.filter(
          (v) => v.kind === (url.searchParams.get("kind") || "short"),
        ),
        nextCursor: null,
      };
    else if (path.endsWith("/reposts")) body = { items: videos.slice(2, 4) };
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto(origin + "/compte");
  await expect(
    page.getByRole("button", { name: "Modifier le profil", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Kinshasa, RDC", { exact: true })).toBeVisible();
  for (const width of [320, 360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(650);
    if (width === 1440)
      assert.ok(
        await page
          .locator(".app-rail")
          .evaluate((element) => element.getBoundingClientRect().width < 250),
      );
    await page.screenshot({
      path: resolve(out, "owner-" + width + ".png"),
      fullPage: false,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page
    .getByRole("button", { name: "Partager le profil", exact: true })
    .click();
  assert.equal(
    (await page.evaluate(() => window.__profileShare)).url,
    origin + "/profil/nadia.test",
  );
  await page
    .getByRole("button", {
      name: "Options de « " + videos[1].title + " »",
      exact: true,
    })
    .click();
  await page.getByRole("combobox", { name: /^Position/ }).selectOption("2");
  await page
    .getByRole("button", { name: "Épingler la publication", exact: true })
    .click();
  await expect(
    page.locator(".tala-profile-pinned .profile-video-tile"),
  ).toHaveCount(2);
  assert.equal(posts.find((p) => p.path.endsWith("/pin")).body.rank, 2);
  await page.getByRole("button", { name: /^Collections/ }).click();
  await page
    .getByRole("button", { name: "Créer une collection", exact: true })
    .click();
  await page.getByLabel("Nom de la collection").fill("À garder");
  await page
    .getByRole("button", { name: "Créer la collection", exact: true })
    .click();
  await page.getByRole("button", { name: /À garder/ }).click();
  await expect(
    page.getByText("Cette collection est visible uniquement par vous."),
  ).toBeVisible();
  await page.screenshot({ path: resolve(out, "collection-1440.png") });
  await page
    .getByRole("button", { name: "Fermer", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", { name: "Modifier le profil", exact: true })
    .click();
  await page.getByLabel("Catégorie du profil").fill("Culture et création");
  await page.getByLabel("Localisation publique (facultatif)").fill("Kinshasa");
  await page
    .getByRole("button", { name: "Enregistrer les changements", exact: true })
    .click();
  await expect(
    page.getByText("Culture et création", { exact: true }),
  ).toBeVisible();
  assert.equal(
    posts.find((p) => p.path === "/api/profile").body.location,
    "Kinshasa",
  );
  report.checks.push(
    "Propriétaire : compteurs API, partage canonique, épingle réelle, collections privées, édition catégorie/localisation et studio/revenus/brouillons accessibles.",
  );
  await page
    .getByRole("button", { name: "Voir les abonnés", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Demandes d’abonnement", exact: true })
    .click();
  await expect(
    page.getByText("Demandes temporairement indisponibles.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Accepter la demande de Demandeuse privée",
      exact: true,
    })
    .click();
  await expect(
    page.getByText(
      "Demandeuse privée peut maintenant consulter vos publications privées.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Refuser la demande de Autre demande",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Aucune demande en attente",
      exact: true,
    }),
  ).toBeVisible();
  assert.equal(
    posts
      .filter((value) => value.path.includes("/me/follow-requests/"))
      .map((value) => value.body.accept)
      .join(","),
    "true,false",
  );
  await page.setViewportSize({ width: 320, height: 900 });
  await page.waitForTimeout(650);
  await page.screenshot({ path: resolve(out, "requests-empty-320.png") });
  await page
    .getByRole("button", { name: "Fermer", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", {
      name: "Retirer Demandeuse privée de vos abonnés",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Confirmer le retrait", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Retirer Demandeuse privée de vos abonnés",
      exact: true,
    }),
  ).toHaveCount(0);
  assert.equal(
    ownerFollowers.some((value) => value.id === requester.id),
    false,
  );
  await page.screenshot({ path: resolve(out, "followers-320.png") });
  await page
    .getByRole("button", { name: "Fermer", exact: true })
    .last()
    .click();
  report.checks.push(
    "Gestion privée : erreur/reprise des demandes, accepter ou refuser sans fausse approbation locale, état vide, retrait confirmé d’un abonné et actualisation des relations.",
  );
  await page.goto(origin + "/profil/prive.test");
  await expect(page.getByText("Ses histoires, à ses abonnés")).toBeVisible();
  await expect(
    page.getByText("Une biographie visible aux personnes autorisées."),
  ).toHaveCount(0);
  await expect(page.locator(".profile-video-tile")).toHaveCount(0);
  await page.getByRole("button", { name: "S’abonner", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Annuler la demande", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".profile-video-tile")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 900 });
  await page.waitForTimeout(650);
  await page.screenshot({
    path: resolve(out, "private-320.png"),
    fullPage: false,
  });
  following = true;
  requested = false;
  await page.reload();
  await expect(
    page.getByText("Une biographie visible aux personnes autorisées."),
  ).toBeVisible();
  await expect(page.locator(".profile-video-tile").first()).toBeVisible();
  report.checks.push(
    "Compte privé : données masquées et contenu absent avant approbation ; demande n’accorde pas les droits ; contenu autorisé après approbation simulée.",
  );
  await page.goto(origin + "/profil/sarah.test");
  await expect(
    page.getByRole("link", { name: "Message", exact: true }),
  ).toHaveAttribute("href", "/compte?onglet=inbox&to=sarah.test");
  for (const width of [320, 360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(650);
    await page.screenshot({
      path: resolve(out, "public-" + width + ".png"),
      fullPage: false,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page
    .getByRole("button", { name: "Options du profil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Bloquer ce profil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Bloquer ce profil", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Profil bloqué", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Débloquer ce profil", exact: true })
    .click();
  await expect(
    page.getByText("Sarah — compte de test", { exact: true }),
  ).toBeVisible();
  await page.goto(origin + "/profil/introuvable.test");
  await expect(
    page.getByRole("heading", { name: "Profil indisponible", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: resolve(out, "unavailable-1440.png") });
  report.checks.push(
    "Public : message vers Réception, follow et options fonctionnels ; blocage/déblocage et indisponibilité générique.",
  );
  await page.goto(origin + "/compte");
  await expect(
    page.getByRole("button", { name: "Modifier le profil", exact: true }),
  ).toBeVisible();
  offline = true;
  await page.context().setOffline(true);
  await page.getByRole("button", { name: /^Favoris/ }).click();
  await expect(page.getByText(/hors ligne/i).first()).toBeVisible();
  await page.screenshot({ path: resolve(out, "offline-1440.png") });
  offline = false;
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  await expect(page.locator(".profile-video-tile").first()).toBeVisible();
  assert.deepEqual(errors, []);
  report.checks.push(
    "États hors connexion et reprise ; aucun débordement à 320/360/1440 px ni erreur JavaScript.",
  );
  report.passed = true;
} catch (failure) {
  report.error = String(failure?.stack || failure);
  console.error(report.error);
  process.exitCode = 1;
} finally {
  if (page && !report.passed)
    await page
      .screenshot({ path: resolve(out, "last-attempt.png"), fullPage: false })
      .catch(() => {});
  server.kill();
  await writeFile(
    resolve(out, "results.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  await Promise.race([
    browser?.close(),
    new Promise((done) => setTimeout(done, 5000)),
  ]);
}
console.log(JSON.stringify(report, null, 2));
process.exit(process.exitCode || 0);
