import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { expect } from "@playwright/test";

export async function storyFlow({
  page,
  context,
  browser,
  origin,
  publicProfile,
  ffmpeg,
}) {
  const proof = "../docs/qa/stories-20261210";
  await mkdir(proof, { recursive: true });
  const photo = execFileSync(ffmpeg, [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=96x160:rate=1",
    "-frames:v",
    "1",
    "-threads",
    "1",
    "-c:v",
    "png",
    "-f",
    "image2pipe",
    "-",
  ]);
  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto(origin);
  const home = page.getByRole("region", { name: "Stories de l’accueil" });
  await home
    .getByRole("button", { name: "Ajouter une story", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Fichier de la story")
    .setInputFiles({
      name: "fixture.png",
      mimeType: "image/png",
      buffer: photo,
    });
  await dialog.getByLabel("Légende").fill("Scène de test à Kinshasa");
  await dialog.getByRole("button", { name: "Publier la story" }).click();
  await expect(home.getByRole("button", { name: "Ma story" })).toBeVisible({ timeout: 25000 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const modes = page.getByRole("navigation", { name: "Votre fil" });
  const assertNoOverlap = async () => {
    const nav = await modes.boundingBox();
    const row = await home.boundingBox();
    assert.ok(nav && row && nav.y + nav.height <= row.y, "Les filtres ne recouvrent pas les stories");
  };
  await assertNoOverlap();
  await page.screenshot({ path: proof + "/web-home-320.png" });
  await page.setViewportSize({ width: 360, height: 880 });
  await assertNoOverlap();
  await home.getByRole("button", { name: "Ma story" }).click();
  const homeImage = page.getByRole("dialog", { name: "Ma story" }).getByRole("img", { name: "Scène de test à Kinshasa" });
  await expect.poll(() => homeImage.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: proof + "/web-home-player-360.png" });
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto(origin + "/compte");
  await expect(
    page.getByRole("button", { name: "Stories récentes" }),
  ).toBeVisible({ timeout: 25000 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: proof + "/web-owner-320.png" });

  await page.getByRole("button", { name: "Stories récentes" }).click();
  dialog = page.getByRole("dialog");
  const image = dialog.getByRole("img", { name: "Scène de test à Kinshasa" });
  await expect
    .poll(() => image.evaluate((img) => img.naturalWidth))
    .toBeGreaterThan(0);
  const mediaPath = await image.getAttribute("src");
  const sharing = await browser.newContext();
  try {
    assert.equal((await sharing.request.get(origin + mediaPath)).status(), 404);
    const guestHome = await sharing.newPage();
    await guestHome.goto(origin);
    await expect(guestHome.getByRole("region", { name: "Stories de l’accueil" })
      .getByText("Aucune story récente.")).toBeVisible();
  } finally {
    await sharing.close();
  }
  await page.screenshot({ path: proof + "/web-story-320.png" });
  await page.keyboard.press("Escape");

  await page
    .getByRole("button", { name: "Gérer mes stories et albums" })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Créer un album à la une" }).click();
  await dialog.getByLabel("Nom de l’album").fill("Souvenirs");
  await dialog
    .getByRole("checkbox", { name: "Scène de test à Kinshasa" })
    .check();
  await dialog.getByRole("button", { name: "Enregistrer l’album" }).click();
  await expect(
    dialog.getByRole("button", { name: "Modifier « Souvenirs »" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 880 });
  await page.goto(publicProfile);
  await page.getByRole("button", { name: "Souvenirs", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Souvenirs" }).getByRole("img"),
  ).toBeVisible();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: proof + "/web-highlight-360.png" });
  await page.keyboard.press("Escape");

  await page.goto(origin + "/compte");
  await page
    .getByRole("button", { name: "Gérer mes stories et albums" })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Supprimer", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Confirmer la suppression de la story" })
    .click();
  await expect(
    dialog.getByText("Aucune story dans votre archive."),
  ).toBeVisible();
  assert.equal((await context.request.get(origin + mediaPath)).status(), 404);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 1000 });
}
