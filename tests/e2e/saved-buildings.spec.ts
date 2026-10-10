import { expect, test, type Page } from "@playwright/test";

/**
 * SavedBuilding — account sync for 3D-map pins.
 *
 * Covers the round-trip the spec requires: pin → account, cleared
 * localStorage → restored from the account, note edit → persisted,
 * unpin → removed. The server list is authoritative, so each step
 * asserts against `GET /api/saved-buildings`, not just the UI.
 *
 * Uses `?debug=1` (documented hook) to wait for a real map load, so it
 * inherits the generous timeouts of the other 3D-map tests.
 */

type DebugMap = {
  isStyleLoaded: () => boolean;
  loaded: () => boolean;
};
type DebugManager = { map: DebugMap };

type SavedPin = {
  pinId: string;
  kind: string;
  name: string;
  lng: number;
  lat: number;
  height: number;
  note: string | null;
};

const PIN_ID = "demo-tower";
const PINS_KEY = "malekano-map3d-pins";
const NOTE = "بازدید شنبه ساعت ۱۰";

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
  // Soft-wait: full tile load can lag on a slow network without
  // affecting the DOM-driven interactions these tests perform.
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

/** Current account pins as seen by the API (null when signed out). */
async function listServerPins(
  page: Page,
): Promise<SavedPin[] | null> {
  const response = await page.context().request.get("/api/saved-buildings");
  if (response.status() !== 200) return null;
  const body = (await response.json()) as { data: { pins: SavedPin[] } };
  return body.data.pins;
}

async function findServerPin(page: Page): Promise<SavedPin | undefined> {
  const pins = await listServerPins(page);
  return pins?.find((pin) => pin.pinId === PIN_ID);
}

test.describe("saved buildings (account pin sync)", () => {
  test.setTimeout(150_000);

  test("the API rejects anonymous callers", async ({ request }) => {
    const list = await request.get("/api/saved-buildings");
    expect(list.status()).toBe(401);
    const body = (await list.json()) as { error: { code: string } };
    expect(body.error.code).toBe("UNAUTHENTICATED");

    const post = await request.post("/api/saved-buildings", {
      data: { pinId: "x", name: "x", lng: 51, lat: 35, height: 10 },
    });
    expect(post.status()).toBe(401);

    const del = await request.delete("/api/saved-buildings?pinId=x");
    expect(del.status()).toBe(401);
  });

  test("pin, note and unpin stay in sync with the account", async ({
    page,
  }) => {
    // Sign in through the API — same cookie the UI sets, without the
    // extra page round-trips (and without tripping the login form flow).
    const login = await page.context().request.post("/api/auth/login", {
      data: { email: "user@example.com", password: "123456789" },
    });
    expect(login.ok()).toBeTruthy();

    // Deterministic baseline: drop anything a previous run left behind.
    const cleanup = await page
      .context()
      .request.delete(`/api/saved-buildings?pinId=${PIN_ID}`);
    expect(cleanup.ok()).toBeTruthy();
    expect(await findServerPin(page)).toBeUndefined();

    /* ------------------------------------------------- pin → account */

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
    await panel
      .getByRole("button", { name: "نشان‌کردن به عنوان ملک" })
      .click();
    await expect(
      panel.getByRole("button", { name: "نشان‌شده به عنوان ملک" }),
    ).toBeVisible();

    // The sync POST is fire-and-forget — poll until the account has it.
    await expect
      .poll(async () => (await findServerPin(page)) ?? null, {
        timeout: 20_000,
      })
      .not.toBeNull();

    const saved = await findServerPin(page);
    expect(saved?.kind).toBe("building");
    expect(saved?.name).toBe("برج نمونه پلاس");
    expect(saved?.note).toBeNull();
    expect(saved?.lng).toBeGreaterThan(50);
    expect(saved?.lng).toBeLessThan(53);
    expect(saved?.lat).toBeGreaterThan(34);
    expect(saved?.lat).toBeLessThan(37);
    expect(saved?.height).toBeGreaterThan(0);

    // The pin is also persisted locally (session copy).
    const local = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      PINS_KEY,
    );
    expect(local).toContain(PIN_ID);

    /* ------------------------------------ localStorage wipe → restore */

    await page.evaluate((key) => window.localStorage.removeItem(key), PINS_KEY);
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), PINS_KEY),
    ).toBeNull();

    await page.reload();
    await waitForMapLoaded(page);

    // The account list is authoritative: the chip is back although the
    // local copy was destroyed…
    await expect(
      page.getByRole("button", {
        name: "نمایش ملک نشان‌شده برج نمونه پلاس روی نقشه",
      }),
    ).toBeVisible();

    // …and the local copy has been rebuilt from the account.
    const rebuilt = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      PINS_KEY,
    );
    expect(rebuilt).toContain(PIN_ID);

    /* ------------------------------------------------- note → account */

    await page
      .getByRole("button", {
        name: "نمایش ساختمان برج نمونه پلاس روی نقشه",
      })
      .click();
    await expect(panel).toBeVisible();
    const noteField = page.locator("#pin-note");
    await expect(noteField).toBeVisible();
    await noteField.fill(NOTE);
    await noteField.blur();

    await expect
      .poll(async () => (await findServerPin(page))?.note ?? null, {
        timeout: 20_000,
      })
      .toBe(NOTE);

    /* ------------------------------------------------ unpin → account */

    await page
      .getByRole("button", { name: "حذف نشان برج نمونه پلاس" })
      .click();
    await expect(
      page.getByRole("button", {
        name: "نمایش ملک نشان‌شده برج نمونه پلاس روی نقشه",
      }),
    ).toHaveCount(0);

    await expect
      .poll(async () => (await findServerPin(page)) ?? null, {
        timeout: 20_000,
      })
      .toBeNull();

    // Local copy is clean too — nothing resurrects on the next load.
    const afterUnpin = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      PINS_KEY,
    );
    expect(afterUnpin ?? "[]").not.toContain(PIN_ID);

    await page.reload();
    await waitForMapLoaded(page);
    await expect(
      page.getByRole("button", {
        name: "نمایش ملک نشان‌شده برج نمونه پلاس روی نقشه",
      }),
    ).toHaveCount(0);
  });
});
