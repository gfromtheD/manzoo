import { expect, test, type Page } from "@playwright/test";

/**
 * Fondo de la plataforma: un degradado verde horizontal, fijo e igual en todas las secciones (Inicio, Películas, Cortos,
 * fichas, buscador…), sin cambiar con cada portada. Las páginas públicas (bienvenida y textos legales)
 * siguen con la aurora.
 */
test.use({ viewport: { width: 1280, height: 900 } });

const PAGES = ["/inicio", "/cortos", "/peliculas", "/buscador"];

async function open(page: Page, path: string) {
  await page.context().addCookies([{ name: "gma_guest", value: "1", url: `http://localhost:${process.env.E2E_PORT ?? 3000}` }]);
  await page.goto(path, { waitUntil: "load" });
  await page.waitForTimeout(600);
}

const backdropInfo = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector("[data-site-backdrop]") as HTMLElement | null;
    if (!el) return null;
    const cs = getComputedStyle(el);
    const layers = cs.backgroundImage;
    return {
      position: cs.position,
      zIndex: cs.zIndex,
      pointerEvents: cs.pointerEvents,
      ariaHidden: el.getAttribute("aria-hidden"),
      background: cs.backgroundColor,
      layers,
      filters: [...el.querySelectorAll("*")].map((d) => getComputedStyle(d).filter).filter((f) => f !== "none"),
      box: [Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)],
      viewport: [innerWidth, innerHeight],
    };
  });

for (const path of PAGES) {
  test(`${path}: un único fondo fijo con el degradado verde, detrás del contenido, sin aurora ni brillo por portada`, async ({ page }) => {
    await open(page, path);
    await expect(page.locator("[data-site-backdrop]")).toHaveCount(1);
    await expect(page.locator("[data-site-aurora]")).toHaveCount(0);
    const info = await backdropInfo(page);
    expect(info).not.toBeNull();
    expect(info!.position).toBe("fixed");
    expect(info!.zIndex).toBe("-1");
    expect(info!.pointerEvents).toBe("none");
    expect(info!.ariaHidden).toBe("true");
    expect(info!.background).toBe("rgb(7, 7, 9)");
    expect(info!.layers).toMatch(/linear-gradient\(90deg/);
    expect(info!.layers, "el verde más vivo, hacia el 40 %").toContain("rgb(15, 85, 62)");
    expect(info!.filters, "es un degradado: el navegador no aplica blur()").toEqual([]);
    expect(info!.box).toEqual(info!.viewport);
  });
}

test("la ficha de un título usa el mismo fondo fijo, no el de su portada", async ({ page }) => {
  await open(page, "/cortos");
  const href = await page.evaluate(() =>
    [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href") ?? "").find((h) => /^\/cortos\/[^/]+$/.test(h) && !h.includes("coleccion")),
  );
  expect(href).toBeTruthy();
  await open(page, href!);
  await expect(page.locator("[data-site-backdrop]")).toHaveCount(1);
  expect((await backdropInfo(page))!.layers).toMatch(/linear-gradient\(90deg/);
});

test("al navegar entre secciones el fondo es siempre el mismo", async ({ page }) => {
  await open(page, "/inicio");
  const first = (await backdropInfo(page))!.layers;
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Cortos" }).click();
  await expect(page).toHaveURL(/\/cortos/);
  await expect(page.locator("[data-site-backdrop]")).toHaveCount(1);
  expect((await backdropInfo(page))!.layers).toBe(first);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Películas" }).click();
  await expect(page).toHaveURL(/\/peliculas/);
  expect((await backdropInfo(page))!.layers).toBe(first);
});

test("las páginas legales (públicas) siguen con la aurora", async ({ page }) => {
  await open(page, "/terminos");
  await expect(page.locator("[data-site-aurora]")).toHaveCount(1);
  await expect(page.locator("[data-site-backdrop]")).toHaveCount(0);
});

test("el contenido queda por encima del fondo", async ({ page }) => {
  await open(page, "/cortos");
  const info = await page.evaluate(() => {
    const title = document.querySelector("main h1, main h2") as HTMLElement | null;
    const backdrop = document.querySelector("[data-site-backdrop]") as HTMLElement;
    return { backdropZ: Number(getComputedStyle(backdrop).zIndex), titleVisible: !!title && title.getBoundingClientRect().height > 0 };
  });
  expect(info.backdropZ).toBeLessThan(0);
  expect(info.titleVisible).toBe(true);
});
