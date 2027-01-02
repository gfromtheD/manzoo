import { defineConfig } from "@playwright/test";

/** Pruebas de lógica: no abren navegador ni arrancan la web, así que tardan segundos y no necesitan variables de entorno. */
export default defineConfig({ testDir: "./e2e/unit", timeout: 30_000, fullyParallel: true, reporter: [["list"]] });
