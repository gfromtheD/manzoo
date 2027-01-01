/**
 * Captura de Inicio "compuesta" para la tele de la portada: barra de navegación más grande, portada destacada más baja,
 * y debajo varias filas a menor tamaño (Continuar viendo → Selección de Manzoo → Recién llegados → …) para que se vea
 * una interfaz llena. «Continuar viendo» se añade en la captura: los invitados no tienen historial.
 * Uso: node shot-inicio-tele.cjs <ruta-del-repo> <carpeta> [patrón del título destacado]
 */
const path = require("path");
const [repo, outDir, want = "marisa"] = process.argv.slice(2);
/** Obra que sale en la portada destacada de la tele. */
const HERO = { title: "Marisa y Gomoso", director: "Pablo Parés", image: "/api/media/f1caf6a4-37d4-4583-881a-8a1be32b59a6" };
const { chromium } = require(path.join(repo, "node_modules", "@playwright", "test"));
(async () => {
  const browser = await chromium.launch();
  // Ventana muy ancha = navegador con el zoom alejado: caben muchas más tarjetas por fila y más filas.
  const W = 4000, H = 2000;
  // portada destacada: las 8 del carrusel cambian en cada sesión; se prueban sesiones y puntos hasta dar con la pedida
  const re = new RegExp(want, "i");
  let page, found = false;
  for (let attempt = 0; attempt < 1 && !found; attempt++) {
    if (page) await page.context().close();
    const saved = path.join(outDir, `sesion-${want}.json`);
    const storageState = attempt === 0 && require("fs").existsSync(saved) ? saved : undefined;
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: "reduce", storageState });
    await context.addCookies([{ name: "gma_guest", value: "1", url: "http://localhost:3000" }]);
    page = await context.newPage();
    await page.goto("http://localhost:3000/inicio", { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(5000);
    for (let i = 1; i <= 8; i++) {
      if (re.test(await page.evaluate(() => document.querySelector("h1")?.textContent ?? ""))) { found = true; break; }
      await page.click(`[aria-label="Ir a la diapositiva ${i} de 8"]`).catch(() => {});
      await page.waitForTimeout(2500);
    }
  }
  console.log("portada:", await page.evaluate(() => document.querySelector("h1")?.textContent));
  if (found) await page.context().storageState({ path: path.join(outDir, `sesion-${want}.json`) });
  console.log(await page.evaluate((HERO) => {
    const header = document.querySelector("header");
    // a 4000 px todo sale pequeño: se agrandan la barra, el texto de la portada y los títulos de las filas
    header.style.zoom = "2";
    // la barra agrandada lleva su propio fondo oscuro de arriba abajo, y la portada empieza justo debajo
    // (si no, la franja oscura acababa a mitad del logo)
    header.style.background = "#070709";
    const hero = document.querySelector("h1").closest("section");
    hero.style.height = "860px";
    hero.style.marginTop = "0";
    const heroText = document.querySelector("h1").parentElement;
    heroText.style.zoom = "1.4";
    const rowOf = (title) => [...document.querySelectorAll("h2")].find((h) => h.textContent.trim() === title)?.closest("section");
    const recent = rowOf("Recién llegados");
    const pick = rowOf("Selección de Manzoo");
    const rows = recent.parentElement;
    // más tarjetas por fila: el carrusel reparte el ancho entre --n tarjetas (4 en escritorio)
    rows.querySelectorAll("[class*='--n:']").forEach((el) => el.style.setProperty("--n", "7"));
    rows.style.setProperty("--n", "7");
    rows.querySelectorAll("h2").forEach((h) => { h.closest("div.mb-3, div").style.zoom = "1.6"; });
    // «Continuar viendo»: copia de «Recién llegados» con otro orden de tarjetas y barras de progreso
    const cont = recent.cloneNode(true);
    cont.querySelector("h2").textContent = "Continuar viendo";
    const sub = [...cont.querySelectorAll("p,span")].find((e) => e.textContent.trim().startsWith("Lo último"));
    if (sub) sub.textContent = "Retoma donde lo dejaste";
    const pct = [0.62, 0.35, 0.8, 0.18, 0.5, 0.7, 0.42];
    cont.querySelectorAll("img").forEach((img, i) => {
      const box = img.parentElement;
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      const bar = document.createElement("div");
      bar.style.cssText = "position:absolute;left:8px;right:8px;bottom:8px;height:4px;border-radius:9999px;overflow:hidden;background:rgba(255,255,255,.18);z-index:10";
      bar.innerHTML = `<div style="height:100%;width:${pct[i % pct.length] * 100}%;background:#22B16B;border-radius:9999px"></div>`;
      box.appendChild(bar);
    });
    // la copia empezaría por las mismas portadas que «Recién llegados»: se rota para que no se repitan a la vista
    const track = cont.querySelector("img")?.closest("ul, [class*='flex']");
    if (track && track.children.length > 5) for (let k = 0; k < 5; k++) track.appendChild(track.firstElementChild);
    rows.insertBefore(cont, rows.firstElementChild);
    cont.querySelector("h2").closest("div").style.zoom = "1.6";
    if (pick) rows.insertBefore(pick, cont.nextSibling);
    // «Selección de Manzoo» tiene baldosas propias muy grandes, dimensionadas con --s (que la página recalcula):
    // se fuerza un --s menor con !important
    if (pick) {
      pick.dataset.teleSel = "1";
      const css = document.createElement("style");
      css.id = "tele-sel";
      css.textContent = "[data-tele-sel] [style*='--s']{--s:1.45!important}";
      document.head.appendChild(css);
      pick.querySelector("h2").closest("div").style.zoom = "1.6";
    }
    // Portada destacada fija (las 8 del carrusel salen al azar en cada visita): se pone la obra pedida encima
    const heroSection = document.querySelector("h1").closest("section");
    document.querySelector("h1").textContent = HERO.title;
    const director = document.querySelector("h1").nextElementSibling;
    if (director) director.textContent = HERO.director;
    heroSection.querySelectorAll("img").forEach((img) => { img.removeAttribute("srcset"); img.src = HERO.image; });
    heroSection.querySelectorAll("video").forEach((v) => v.remove());
    // fondo negro en lugar del degradado verde de la plataforma
    const bg = document.createElement("style");
    bg.textContent = "[data-site-backdrop]{background:#070709!important}html,body{background:#070709!important}";
    document.head.appendChild(bg);
    return "filas: " + [...rows.querySelectorAll("h2")].map((h) => h.textContent.trim()).join(" | ");
  }, HERO));
  await page.evaluate(() => window.scrollTo(0, 0));
  // «Selección»: se ajusta el tamaño de las baldosas hasta que la fila llegue justo al borde derecho (sin hueco)
  for (let pass = 0; pass < 4; pass++) {
    const r = await page.evaluate(() => {
      const row = document.querySelector("[data-tele-sel]");
      const track = row?.querySelector("[class*='snap-x']");
      const css = document.getElementById("tele-sel");
      if (!track || !css) return "sin fila";
      const kids = [...track.children].filter((c) => c.getBoundingClientRect().width > 0);
      const left = kids[0].getBoundingClientRect().left;
      const right = kids[kids.length - 1].getBoundingClientRect().right;
      const target = track.getBoundingClientRect().right - 24;
      const s = Number(css.textContent.match(/--s:([\d.]+)/)[1]);
      const next = s * (target - left) / (right - left);
      css.textContent = `[data-tele-sel] [style*='--s']{--s:${next.toFixed(3)}!important}`;
      return `--s ${s.toFixed(3)} -> ${next.toFixed(3)}`;
    });
    console.log("selección:", r);
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => [...document.images].filter((i) => { const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && r.width > 0; }).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 60000 }).catch(() => console.log("algunas imágenes no cargaron"));
  await page.waitForTimeout(2500);
  console.log("fila selección modificada sigue montada:", await page.evaluate(() => !!document.querySelector("[data-tele-sel]")));
  await page.screenshot({ path: path.join(outDir, "inicio-final.png"), type: "png" });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
