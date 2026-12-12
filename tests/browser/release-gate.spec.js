const { test, expect } = require('@playwright/test');

const viewports = [
  { name: 'phone', width: 360, height: 740 },
  { name: 'tablet', width: 768, height: 900 },
  { name: 'desktop', width: 1440, height: 900 },
];

// The advanced studio (/app) and Campaign Factory (/campaigns) are retired
// for users. Their old bookmarks land on the photoshoot, and no page links to them.
for (const path of ['/app', '/campaigns']) {
  test(`old ${path} bookmark opens the photoshoot`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/shoot$/);
    await expect(page.getByRole('heading', { name: 'Your product, shot for every channel. Press Go.' })).toBeVisible();
  });
}

for (const viewport of viewports) {
  test(`home and photoshoot ${viewport.name} show only the main flow`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of ['/', '/shoot']) {
      await page.goto(path);
      await expect(page.locator('a[href^="/app"], a[href^="/campaigns"]')).toHaveCount(0);
    }
    // /shoot lost its nav row; the header still fits without sideways scroll.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

for (const viewport of viewports) {
  test(`home ${viewport.name} leads with the free trial sign-up`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const tryFree = page.locator('#heroTryFree');
    await expect(tryFree).toBeVisible();
    await expect(tryFree).toHaveText('Try it free');
    await expect(tryFree).toHaveAttribute('href', '/signup');
    await expect(page.locator('#heroSignIn')).toHaveAttribute('href', '/login');
    await expect(page.locator('#heroTrialNote')).toContainText(/Start with \d+ free credits/);
    if (viewport.name !== 'phone') await expect(tryFree).toBeInViewport();
    await expect(page.locator('#waitlistForm')).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
