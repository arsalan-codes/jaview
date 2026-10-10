import { expect, test, type Page } from "@playwright/test";

import { topmostMarker } from "./helpers";

/**
 * Merged interactive map (/map?city=… — the former /map3d view).
 *
 * These tests load real vector tiles from OpenFreeMap, so they get a
 * generous timeout. `?debug=1` exposes the MapManager on
 * `window.__map3d` for map-state assertions (documented debug hook).
 */

type DebugMap = {
  isStyleLoaded: () => boolean;
  loaded: () => boolean;
  getPitch: () => number;
  getZoom: () => number;
  setZoom: (zoom: number) => void;
  getLayer: (id: string) => Record<string, unknown> | undefined;
  getSource: (id: string) => unknown;
  queryRenderedFeatures: (options?: { layers?: string[] }) => unknown[];
};

type DebugManager = {
  map: DebugMap;
  buildingsAvailable: boolean;
};

test.describe("3D map module", () => {
  test.setTimeout(240_000);

  /** Wait until the engine is ready AND the style finished loading. */
  async function waitForMapLoaded(page: Page) {
    await expect(page.locator("[data-ready]")).toHaveAttribute(
      "data-ready",
      "true",
      { timeout: 90_000 },
    );
    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return manager?.map?.isStyleLoaded?.() === true;
      },
      undefined,
      { timeout: 150_000 },
    );
    // Soft-wait for the full tile load: on a slow tile network loaded()
    // can lag behind long after the style + markers are usable, and the
    // feature assertions below do their own targeted waits.
    await page
      .waitForFunction(
        () => {
          const manager = (
            window as unknown as { __map3d?: DebugManager | null }
          ).__map3d;
          return manager?.map?.loaded?.() === true;
        },
        undefined,
        { timeout: 20_000 },
      )
      .catch(() => {});
  }

  test("renders style, detects buildings and renders their 3D extrusions", async ({
    page,
  }) => {
    await page.goto("/map?city=tehran&debug=1");
    await waitForMapLoaded(page);

    // The merged city view opens at a city-level zoom — move to building
    // level, where the extrusions render.
    await page.evaluate(() => {
      const manager = (
        window as unknown as { __map3d?: DebugManager | null }
      ).__map3d;
      manager?.map?.setZoom?.(16.5);
    });
    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (manager?.map?.getZoom?.() ?? 0) > 16;
      },
      undefined,
      { timeout: 20_000 },
    );

    const base = await page.evaluate(() => {
      const manager = (
        window as unknown as { __map3d?: DebugManager | null }
      ).__map3d;
      const map = manager?.map;
      if (!manager || !map) return null;
      const buildingsLayer = map.getLayer("app-3d-buildings");
      return {
        styleLoaded: map.isStyleLoaded(),
        buildingsAvailable: manager.buildingsAvailable,
        buildingsLayer: Boolean(buildingsLayer),
        buildingsSourceLayer:
          buildingsLayer?.sourceLayer ??
          buildingsLayer?.["source-layer"] ??
          null,
        customLayer: Boolean(map.getLayer("app-custom-buildings-extrusion")),
        highlightSource: Boolean(map.getSource("app-map3d-highlight")),
      };
    });

    expect(base).not.toBeNull();
    expect(base?.styleLoaded).toBe(true);
    expect(base?.buildingsAvailable).toBe(true);
    expect(base?.buildingsLayer).toBe(true);
    expect(base?.buildingsSourceLayer).toBeTruthy();
    expect(base?.customLayer).toBe(true);
    expect(base?.highlightSource).toBe(true);

    // Buildings are hidden in 2D — switch to 3D.
    await page.getByRole("button", { name: "نمای سه‌بعدی" }).click();
    await expect(page.locator("[data-mode='3d']")).toBeVisible();
    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (manager?.map?.getPitch?.() ?? 0) > 40;
      },
      undefined,
      { timeout: 20_000 },
    );

    // Wait until the extrusions actually render at building-level zoom.
    await page.waitForFunction(
      () => {
        const map = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d?.map;
        return (
          (map?.queryRenderedFeatures({ layers: ["app-3d-buildings"] })
            .length ?? 0) > 0 &&
          (map?.queryRenderedFeatures({
            layers: ["app-custom-buildings-extrusion"],
          }).length ?? 0) > 0
        );
      },
      undefined,
      { timeout: 45_000 },
    );

    const rendered = await page.evaluate(() => {
      const map = (
        window as unknown as { __map3d?: DebugManager | null }
      ).__map3d?.map;
      if (!map) return null;
      return {
        pitch: map.getPitch(),
        buildings: map.queryRenderedFeatures({
          layers: ["app-3d-buildings"],
        }).length,
        custom: map.queryRenderedFeatures({
          layers: ["app-custom-buildings-extrusion"],
        }).length,
      };
    });

    expect(rendered).not.toBeNull();
    expect(rendered?.pitch).toBeGreaterThan(40);
    expect(rendered?.buildings).toBeGreaterThan(0); // real OSM extrusions
    expect(rendered?.custom).toBeGreaterThan(0); // demo custom buildings
  });

  test("custom building quick-jump selects it and opens the info panel", async ({
    page,
  }) => {
    await page.goto("/map?city=tehran&debug=1");
    await waitForMapLoaded(page);

    await page
      .getByRole("button", {
        name: "نمایش ساختمان برج نمونه پلاس روی نقشه",
      })
      .click();

    const panel = page.getByRole("complementary", {
      name: /اطلاعات ساختمان/,
    });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("برج نمونه پلاس");
    await expect(panel).toContainText("۹۰ متر");
    await expect(panel).toContainText("demo-tower");
    await expect(page.locator("[data-mode]")).toHaveAttribute(
      "data-mode",
      "3d",
    );

    // Selecting registers a highlight that actually renders.
    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (
          (manager?.map
            ?.queryRenderedFeatures({
              layers: ["app-map3d-highlight-extrusion"],
            })
            .length ?? 0) > 0
        );
      },
      undefined,
      { timeout: 15_000 },
    );

    await panel
      .getByRole("button", { name: "بستن اطلاعات ساختمان" })
      .click();
    await expect(panel).toBeHidden();
  });

  test("zoom controls change zoom and OSM attribution is visible", async ({
    page,
  }) => {
    await page.goto("/map?city=tehran&debug=1");
    await waitForMapLoaded(page);

    await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText(
      "OpenStreetMap",
    );

    const zoomBefore = await page.evaluate(
      () =>
        (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d?.map?.getZoom() ?? 0,
    );
    await page.getByRole("button", { name: "بزرگ‌نمایی" }).click();
    await page.waitForFunction(
      (before) => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (manager?.map?.getZoom?.() ?? before) > before + 0.4;
      },
      zoomBefore,
      { timeout: 15_000 },
    );
    const zoomAfter = await page.evaluate(
      () =>
        (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d?.map?.getZoom() ?? 0,
    );
    expect(zoomAfter).toBeGreaterThan(zoomBefore);
  });

  test("pinning a building shows it as a persistent 3D property", async ({
    page,
  }) => {
    await page.goto("/map?city=tehran&debug=1");
    await waitForMapLoaded(page);

    // Select the demo building and pin it.
    await page
      .getByRole("button", {
        name: "نمایش ساختمان برج نمونه پلاس روی نقشه",
      })
      .click();
    const panel = page.getByRole("complementary", {
      name: /اطلاعات ساختمان/,
    });
    await expect(panel).toBeVisible();
    await panel
      .getByRole("button", { name: "نشان‌کردن به عنوان ملک" })
      .click();
    await expect(
      panel.getByRole("button", { name: "نشان‌شده به عنوان ملک" }),
    ).toBeVisible();

    // The pin renders as a 3D volume and appears in the tray.
    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (
          (manager?.map
            ?.queryRenderedFeatures({ layers: ["app-map3d-pins-building"] })
            .length ?? 0) > 0
        );
      },
      undefined,
      { timeout: 15_000 },
    );
    await expect(
      page.getByRole("button", {
        name: "نمایش ملک نشان‌شده برج نمونه پلاس روی نقشه",
      }),
    ).toBeVisible();

    // Persistence across reload (localStorage restore).
    await page.reload();
    await waitForMapLoaded(page);
    await expect(
      page.getByRole("button", {
        name: "نمایش ملک نشان‌شده برج نمونه پلاس روی نقشه",
      }),
    ).toBeVisible();
    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (
          (manager?.map
            ?.queryRenderedFeatures({ layers: ["app-map3d-pins-building"] })
            .length ?? 0) > 0
        );
      },
      undefined,
      { timeout: 15_000 },
    );

    // Unpin removes both the chip and the 3D volume.
    await page
      .getByRole("button", { name: "حذف نشان برج نمونه پلاس" })
      .click();
    await expect(
      page.getByRole("button", {
        name: "نمایش ملک نشان‌شده برج نمونه پلاس روی نقشه",
      }),
    ).toHaveCount(0);
  });

  test("a listing can be shown as a 3D property volume", async ({ page }) => {
    await page.goto("/map?city=tehran&debug=1");
    await waitForMapLoaded(page);

    // Fit the whole seeded coordinate spread (the demo data spans ~1°
    // around Tehran), so the first marker is inside the viewport.
    await page.evaluate(() => {
      const map = (
        window as unknown as { __map3d?: DebugManager | null }
      ).__map3d?.map as unknown as {
        fitBounds: (
          bounds: [[number, number], [number, number]],
          options?: { padding?: number; duration?: number },
        ) => void;
      };
      map.fitBounds(
        [
          [50.5, 34.8],
          [52.4, 37.2],
        ],
        { padding: 40, duration: 0 },
      );
    });
    await page.waitForTimeout(1200);

    // Activate a property marker → show it in 3D.
    await (await topmostMarker(page, ".amlak3d-marker")).click();
    await page.getByRole("button", { name: "نمایش سه‌بعدی ملک" }).click();

    await page.waitForFunction(
      () => {
        const manager = (
          window as unknown as { __map3d?: DebugManager | null }
        ).__map3d;
        return (
          (manager?.map
            ?.queryRenderedFeatures({ layers: ["app-map3d-pins-property"] })
            .length ?? 0) > 0
        );
      },
      undefined,
      { timeout: 15_000 },
    );

    // The pinned tray lists exactly one property pin.
    await expect(
      page.getByRole("button", { name: /نمایش ملک نشان‌شده .* روی نقشه/ }),
    ).toHaveCount(1);
  });
});
