import type { Locator, Page } from "@playwright/test";

/**
 * Pick a map marker that a real user could actually click.
 *
 * Seed listings now sit inside their own city, so at the zoom level a
 * country-wide fitBounds picks, every Tehran listing renders within a few
 * pixels of the others and they stack. `.first()` in DOM order is then
 * buried under a neighbour, and Playwright correctly refuses to click it
 * (another marker intercepts the pointer).
 *
 * A user in that situation clicks whichever pin is on top, so we do the
 * same: walk the markers and return the first whose own centre hit-tests
 * to itself — i.e. the topmost one at that point.
 */
export async function topmostMarker(page: Page, selector: string): Promise<Locator> {
  const markers = page.locator(selector);
  const count = await markers.count();

  for (let index = 0; index < count; index += 1) {
    const marker = markers.nth(index);
    const isTopmost = await marker.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      return hit === element || element.contains(hit);
    });
    if (isTopmost) return marker;
  }

  throw new Error(`no clickable marker among ${count} for ${selector}`);
}
