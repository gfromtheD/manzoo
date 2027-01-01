const path = require("path");
const [repo, outDir] = process.argv.slice(2);
const { chromium } = require(path.join(repo, "node_modules", "@playwright", "test"));
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 2400, height: 1200 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await context.addCookies([{ name: "gma_guest", value: "1", url: "http://localhost:3000" }]);
  const page = await context.newPage();
  const WANT = /cazando perros|sangre de hermanos|puerta|plaga zombie/i;
  await page.goto("http://localhost:3000/inicio", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(5000);
  await page.click(`[aria-label="Ir a la diapositiva ${process.argv[4] ?? 1} de 8"]`).catch(() => {});
  await page.waitForTimeout(4000);
  console.log("portada:", await page.evaluate(() => document.querySelector("h1")?.textContent ?? ""));
  const info = await page.evaluate(() => {
    const h = [...document.querySelectorAll("h2")].find(e => e.textContent.trim() === "Recién llegados");
    if (!h) return "no row";
    let row = h; while (row.parentElement && row.querySelectorAll("img").length < 3) row = row.parentElement;
    const clone = row.cloneNode(true);
    const ch = [...clone.querySelectorAll("h2")].find(e => e.textContent.trim() === "Recién llegados");
    ch.textContent = "Continuar viendo";
    const sub = [...clone.querySelectorAll("p,span")].find(e => e.textContent.trim().startsWith("Lo último"));
    if (sub) sub.textContent = "Retoma donde lo dejaste";
    const pct = [0.62, 0.35, 0.8, 0.18, 0.5, 0.7];
    clone.querySelectorAll("img").forEach((img, i) => {
      const box = img.parentElement; if (getComputedStyle(box).position === "static") box.style.position = "relative";
      const bar = document.createElement("div");
      bar.style.cssText = "position:absolute;left:8px;right:8px;bottom:8px;height:3px;border-radius:9999px;overflow:hidden;background:rgba(255,255,255,.18);z-index:10";
      bar.innerHTML = `<div style="height:100%;width:${pct[i % pct.length] * 100}%;background:#22B16B;border-radius:9999px"></div>`;
      box.appendChild(bar);
    });
    row.parentElement.insertBefore(clone, row);
    return "ok " + clone.querySelectorAll("img").length;
  });
  console.log(info);
  // espera a que todas las imágenes visibles estén cargadas
  await page.waitForFunction(() => [...document.images].filter(i => i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().bottom > 0).every(i => i.complete && i.naturalWidth > 0), null, { timeout: 60000 }).catch(() => console.log("algunas imágenes no cargaron"));
  await page.evaluate(() => window.scrollTo(0, 230));
  await page.waitForTimeout(2500);
  console.log(await page.evaluate(() => document.querySelector("h1, h2")?.textContent.trim()));
  await page.screenshot({ path: path.join(outDir, "inicio-final.png"), type: "png" });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
