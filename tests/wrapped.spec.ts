import { expect, test } from "@playwright/test";

test("Looking back follows Upcoming and links to the latest Wrapped", async ({ page }) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "Track record", exact: true });
  await expect(heading).toBeVisible();
  await expect(heading.getByRole("link")).toHaveCount(0);
  const trackRecord = page.getByRole("region", { name: "Track record", exact: true });
  await expect(trackRecord.getByRole("heading", { name: "Upcoming", level: 3 })).toBeVisible();
  await expect(trackRecord.getByRole("heading", { name: "Looking back", level: 3 })).toBeVisible();
  const lookingBack = trackRecord.getByRole("region", { name: "Looking back", exact: true });
  await expect(lookingBack).toBeVisible();
  const upcomingBox = (await page.locator("#upcoming").boundingBox())!;
  const lookingBackBox = (await lookingBack.boundingBox())!;
  expect(lookingBackBox.y).toBeGreaterThanOrEqual(upcomingBox.y + upcomingBox.height);
  const link = lookingBack.getByRole("link", { name: "All years →", exact: true });
  await expect(link).toHaveAttribute("href", "/wrapped/");
  await link.click();
  await expect(page).toHaveURL(/\/wrapped\/$/);
  await expect(page.locator(".wrapped-page h1")).toHaveText("2026Wrapped");
});

for (const width of [320, 768, 1280]) {
  test(`Looking back is a shared archive panel on home and hire at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/hire/"]) {
      await page.goto(path);
      const trackRecord = page.getByRole("region", { name: "Track record", exact: true });
      const panel = trackRecord.getByRole("region", { name: "Looking back", exact: true });
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("heading", { level: 3 })).toHaveText("Looking back");
      await expect(panel.getByRole("link")).toHaveCount(4);
      for (const year of [2026, 2025, 2024]) {
        await expect(panel.getByRole("link", { name: String(year), exact: true })).toHaveAttribute("href", `/wrapped/${year}/`);
      }
      await expect(panel.getByRole("link", { name: "All years →" })).toHaveAttribute("href", "/wrapped/");
      const box = (await panel.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(await panel.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(Math.ceil(box.width));
      if (path === "/") {
        const upcoming = page.locator("#upcoming");
        const upcomingBox = (await upcoming.boundingBox())!;
        expect(box.y - upcomingBox.y - upcomingBox.height).toBeLessThan(40);
        await expect(panel).toHaveCSS("background-color", await upcoming.evaluate((element) => getComputedStyle(element).backgroundColor));
      }
    }
  });
}

for (const year of [2018, 2019, 2020, 2021, 2022, 2023, 2024]) {
  test(`${year} wrapped is generated and readable`, async ({ page }) => {
    await page.setViewportSize({ width: 500, height: 900 });
    const response = await page.goto(`/wrapped/${year}/`);
    expect(response?.status()).toBe(200);
    const main = page.locator(".wrapped-page");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(`${year}Wrapped`);
    const navigation = main.getByRole("navigation", { name: "Wrapped years" });
    await expect(navigation.getByRole("link")).toHaveCount(9);
    await expect(navigation.locator('[aria-current="page"]')).toHaveText(String(year));
    const navBox = (await navigation.boundingBox())!;
    const gridBox = (await main.locator(".bento-grid").boundingBox())!;
    expect(navBox.y + navBox.height).toBeLessThan(gridBox.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(500);
    for (const medal of await main.locator(".wrapped-tags").all()) {
      expect(await medal.locator("button.wrapped-tag").count()).toBeLessThanOrEqual(3);
    }
    const stats = main.locator("button.wrapped-stat");
    if (await stats.count()) {
      await stats.first().click();
      await expect(main.locator(`[id="${await stats.first().getAttribute("commandfor")}"]`)).toBeVisible();
    }
  });
}

for (const width of [320, 500, 768, 1280]) {
  test(`single wrapped grid stays readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/wrapped/2026");
    const main = page.locator(".wrapped-page");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("2026Wrapped");
    await expect(main.locator(".bento")).toHaveCount(1);
    await expect(main.locator(".bento-grid > .bento-cell").first()).toBeVisible();
    for (const medal of ["Gold", "Silver", "Bronze"]) {
      const tags = main.getByRole("region", { name: new RegExp(`^${medal} topics?$`) });
      await expect(tags).toBeVisible();
      await expect(tags.getByRole("heading")).toContainText(`${medal} topic`);
      expect(await tags.getByRole("listitem").count()).toBeGreaterThan(0);
      const topics = tags.locator("button.wrapped-tag");
      expect(await topics.count()).toBeLessThanOrEqual(3);
      for (const topic of await topics.all()) await expect(topic).toHaveText(/^#/);
    }
    await expect(main).not.toContainText("Distinct content items");
    for (const button of await main.locator("button.wrapped-tag").all()) {
      const popover = main.locator(`[id="${await button.getAttribute("commandfor")}"]`);
      await expect(popover).toBeHidden();
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(popover).toBeVisible();
      await expect(popover.getByRole("heading")).toContainText((await button.textContent())!);
      expect(await popover.getByRole("listitem").count()).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
      await expect(popover).toBeHidden();
    }
    for (const button of await main.locator("button.wrapped-stat").all()) {
      const id = await button.getAttribute("commandfor");
      const popover = main.locator(`[id="${id}"]`);
      await expect(popover).toBeHidden();
      await button.click();
      await expect(popover).toBeVisible();
      await expect(popover.getByRole("listitem")).toHaveCount(Number(await button.textContent()));
      await expect(popover).not.toContainText("2025-");
      await page.keyboard.press("Escape");
      await expect(popover).toBeHidden();
    }
    const firstStat = main.locator("button.wrapped-stat").first();
    await firstStat.focus();
    await page.keyboard.press("Enter");
    await expect(main.locator(`#${await firstStat.getAttribute("commandfor")}`)).toBeVisible();
    await page.keyboard.press("Escape");
    const playLinks = main.locator("a.thumbnail-play");
    expect(await playLinks.count()).toBeGreaterThan(0);
    for (const link of await playLinks.all()) await expect(link).toHaveAccessibleName(/^Watch /);
    await playLinks.first().focus();
    await expect(playLinks.first()).toHaveCSS("outline-style", "solid");
    const titleLinks = main.locator("a.wrapped-title-link");
    expect(await titleLinks.count()).toBeGreaterThan(0);
    for (const link of await titleLinks.all()) await expect(link).toHaveAttribute("href", /^\/(talks\/#|articles\/#|interviews\/#|posts\/)/);
    await expect(main.locator(".wrapped-series .wrapped-title-link")).toHaveAttribute("href", "/articles/#kvj");
    await expect(main.locator(".wrapped-series-page")).toHaveCount(5);
    await expect(main.locator(".wrapped-series img")).toHaveCount(1);
    const sheets = await main.locator(".wrapped-series-page").evaluateAll((pages) => pages.map((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y, bottom: box.bottom };
    }));
    for (let index = 1; index < sheets.length; index++) {
      expect(sheets[index].x).toBeGreaterThan(sheets[index - 1].x);
      expect(sheets[index].y).toBeCloseTo(sheets[0].y, 2);
      expect(sheets[index].bottom).toBeCloseTo(sheets[0].bottom, 2);
    }
    await expect(main.locator(".wrapped-series-range")).toHaveText("01–05");
    await expect(main.locator(".wrapped-series .wrapped-caption-context")).toHaveText("· JavaPro.io · EN / DE");
    const frontPage = main.locator(".wrapped-series-page").first();
    await expect(frontPage.locator(".wrapped-tile-caption h2")).toContainText("Kotlin kontra Java");
    const imageBox = (await frontPage.boundingBox())!;
    const titleBox = (await frontPage.locator("h2").boundingBox())!;
    expect(titleBox.y).toBeGreaterThanOrEqual(imageBox.y);
    expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(imageBox.y + imageBox.height);
    const domain = main.locator('[data-talk-id="drp4lc"]');
    await expect(domain).toHaveCount(1);
    await expect(domain.locator('.thumbnail-image')).toHaveAttribute("src", /drp4lc-2026-08-25/);
    await expect(domain.getByRole("img", { name: "OOP", exact: true })).toBeVisible();
    await expect(domain.locator(".wrapped-tile-caption h2")).toContainText("Domain Re-discovery");
    await expect(domain.locator(".wrapped-also-at")).toContainText("Also at");
    const textTalk = main.locator(".wrapped-topic-text").first();
    await expect(textTalk).toHaveCSS("background-image", "none");
    await expect(textTalk.locator(".wrapped-tile-caption")).toHaveCSS("background-image", /linear-gradient/);
    await expect(textTalk.locator(".wrapped-conference-logo").first()).toBeVisible();
    for (const logo of await main.locator(".wrapped-topic-text .wrapped-conference-logo").all()) {
      await expect(logo).toHaveCSS("object-position", "50% 0%");
    }
    await expect(textTalk.locator(".wrapped-conference").filter({ has: page.locator(".wrapped-conference-logo") }).first()).toHaveText("");
    await expect(textTalk.locator(".wrapped-conferences")).not.toContainText("2026");
    await expect(main.locator('.wrapped-kind-icon[aria-label="Article"]')).toHaveCount(0);
    await expect(main.locator('.wrapped-kind-icon[aria-label="Blog post"]')).toHaveCount(0);
    await expect(main.locator('[data-kind="stories"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const cell of await main.locator(".bento-cell").all()) {
      const box = (await cell.boundingBox())!;
      expect(box.width).toBeGreaterThan(100);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    const gridBox = (await main.locator(".bento-grid").boundingBox())!;
    const lastBox = (await main.locator(".bento-cell").last().boundingBox())!;
    expect(lastBox.x + lastBox.width).toBeCloseTo(gridBox.x + gridBox.width - 1, 0);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      const caption = main.locator(".wrapped-series .wrapped-tile-caption");
      const titleColor = await caption.locator("h2").evaluate((element) => getComputedStyle(element).color);
      await expect(caption.locator(".wrapped-caption-context")).toHaveCSS("color", titleColor);
    }
    await expect(main.locator(".wrapped-year")).toBeVisible();
    const yearNavigation = main.getByRole("navigation", { name: "Wrapped years" });
    await expect(yearNavigation.locator('[aria-current="page"]')).toHaveText("2026");
    await yearNavigation.getByRole("link", { name: "2024", exact: true }).click();
    await expect(page).toHaveURL(/\/wrapped\/2024\/$/);
    await expect(page.getByRole("navigation", { name: "Wrapped years" }).locator('[aria-current="page"]')).toHaveText("2024");
    await page.goBack();
    await domain.locator(".wrapped-title-link").click();
    await expect(page).toHaveURL(/\/talks\/#drp4lc$/);
    await expect(page.locator("#drp4lc")).toBeInViewport();
  });
}
