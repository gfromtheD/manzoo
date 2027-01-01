import { expect, test, type Page } from "@playwright/test";

/**
 * Ficha de un corto o película: el contenido queda por encima del fondo fijo de la plataforma (el de «Cuco», igual en
 * todas las secciones: ver e2e/site-backdrop.spec.ts) y la imagen de cabecera se funde con él en vez de acabar en un
 * escalón de color sólido.
 */
test.use({ viewport: { width: 1280, height: 900 } });

async function open(page: Page, path: string) {
  await page.context().addCookies([{ name: "gma_guest", value: "1", url: `http://localhost:${process.env.E2E_PORT ?? 3000}` }]);
  await page.goto(path, { waitUntil: "load" });
  await page.waitForTimeout(1200);
}

test("el contenido de la ficha queda por encima del fondo y sigue siendo legible", async ({ page }) => {
  await open(page, "/cortos/yasha-gozen");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Similares" })).toBeVisible();
  // Orden de capas: fondo (-1) < pie (1) <= contenido de la ficha (2).
  const z = await page.evaluate(() => {
    const h1 = document.querySelector("h1")!;
    let node: HTMLElement | null = h1;
    let content = 0;
    while (node && node !== document.body) {
      const zi = parseInt(getComputedStyle(node).zIndex, 10);
      if (!Number.isNaN(zi) && getComputedStyle(node).position !== "static" && zi >= 1) { content = Math.max(content, zi); }
      node = node.parentElement;
    }
    const footer = document.querySelector("[data-site-footer]") as HTMLElement;
    return { content, footer: parseInt(getComputedStyle(footer).zIndex, 10) };
  });
  expect(z.content).toBeGreaterThanOrEqual(2);
  expect(z.footer).toBeGreaterThanOrEqual(1);
  expect(z.footer).toBeLessThanOrEqual(z.content);
});

test("la imagen de cabecera se funde hacia abajo (máscara), no acaba en un escalón de color", async ({ page }) => {
  await open(page, "/cortos/yasha-gozen");
  const mask = await page.evaluate(() => {
    const section = document.querySelector("h1")!.closest("section")!;
    const imageBox = section.querySelector("div.relative.overflow-hidden, div.overflow-hidden") as HTMLElement;
    const cs = getComputedStyle(imageBox);
    return { mask: cs.maskImage || cs.webkitMaskImage };
  });
  expect(mask.mask).toMatch(/linear-gradient/);
  expect(mask.mask).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
});

test.describe("la cabecera de la web en la ficha es como en Inicio: no existe hasta que se hace scroll", () => {
  for (const [label, size] of [["escritorio", { width: 1280, height: 900 }], ["móvil", { width: 390, height: 844 }]] as const) {
    test(`${label}: la imagen de la ficha sube por detrás de la cabecera (sin franja distinta arriba)`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, "/cortos/yasha-gozen");
      const info = await page.evaluate(() => {
        const header = document.querySelector("header")!.getBoundingClientRect();
        const section = document.querySelector("h1")!.closest("section")!.getBoundingClientRect();
        return { headerBottom: Math.round(header.bottom), sectionTop: Math.round(section.top) };
      });
      // El hero empieza en lo alto de la página, bajo la cabecera transparente (como el de Inicio).
      expect(info.sectionTop).toBeLessThanOrEqual(0);
      expect(info.headerBottom).toBeGreaterThan(40);
    });

    test(`${label}: hay un degradado oscuro bajo la cabecera para que los menús se lean sobre cualquier imagen`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, "/cortos/yasha-gozen");
      const scrim = await page.evaluate(() => {
        const section = document.querySelector("h1")!.closest("section")!;
        const el = section.querySelector("[data-header-scrim]") as HTMLElement | null;
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), height: Math.round(r.height), image: getComputedStyle(el).backgroundImage };
      });
      expect(scrim).not.toBeNull();
      expect(scrim!.top).toBeLessThanOrEqual(0);
      expect(scrim!.height).toBeGreaterThanOrEqual(80);
      expect(scrim!.image).toMatch(/linear-gradient/);
    });

    test(`${label}: el contenido de la cabecera de la ficha no queda tapado por la barra`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, "/cortos/yasha-gozen");
      const h1Top = await page.evaluate(() => Math.round(document.querySelector("h1")!.getBoundingClientRect().top));
      const headerBottom = await page.evaluate(() => Math.round(document.querySelector("header")!.getBoundingClientRect().bottom));
      expect(h1Top).toBeGreaterThanOrEqual(headerBottom);
    });
  }
});

test("las tarjetas de Detalles son cristal oscuro: toman un poco del color del fondo, sin gris sólido", async ({ page }) => {
  await open(page, "/cortos/yasha-gozen");
  const cards = page.locator("[data-detail-card]");
  expect(await cards.count()).toBeGreaterThanOrEqual(2);
  const info = await cards.first().evaluate((el) => {
    const cs = getComputedStyle(el);
    // Chrome devuelve la transparencia como rgba(r, g, b, a) o como «oklab(l a b / alfa)»: se lee el último número tras « / » o la 4.ª componente.
    const slash = cs.backgroundColor.match(/\/\s*([\d.]+)\s*\)/);
    const rgba = cs.backgroundColor.match(/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/);
    const alpha = slash ? Number(slash[1]) : rgba ? Number(rgba[1]) : 1;
    return { background: cs.backgroundColor, alpha, blur: cs.backdropFilter, border: cs.borderTopWidth, borderColor: cs.borderTopColor };
  });
  // Semitransparente (deja pasar el fondo de la plataforma), no un gris sólido.
  expect(info.alpha, info.background).toBeGreaterThan(0.15);
  expect(info.alpha, info.background).toBeLessThan(0.7);
  expect(info.blur).toMatch(/blur/);
  expect(info.border).toBe("1px");
});

for (const tab of ["Valoraciones", "Comentarios"]) {
  test(`la pestaña ${tab} no tiene superficies de gris sólido: son cristal oscuro como Detalles`, async ({ page }) => {
    await open(page, "/cortos/yasha-gozen");
    await page.getByRole("tab", { name: tab }).click();
    await page.waitForTimeout(2500);
    const solid = await page.evaluate(() => {
      const panel = document.querySelector("[role='tabpanel']")!;
      const found = new Map<string, string>();
      for (const el of panel.querySelectorAll<HTMLElement>("*")) {
        const cs = getComputedStyle(el);
        const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
        if (!m) continue;
        const parts = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
        const [r, g, b] = parts;
        const a = parts.length > 3 ? parts[3]! : 1;
        if (a < 0.8) continue; // transparencias: cristal, skeletons, resaltados
        const isDarkGray = Math.max(r!, g!, b!) <= 0x48 && !(g! > b! + 12); // los verdes de marca no cuentan
        if (isDarkGray && el.getBoundingClientRect().width > 40 && el.getBoundingClientRect().height > 20)
          found.set(`rgb(${r}, ${g}, ${b})`, `${el.tagName}.${String(el.className).slice(0, 60)}`);
      }
      return [...found.entries()];
    });
    expect(solid, `superficies sólidas en ${tab}`).toEqual([]);
  });
}
