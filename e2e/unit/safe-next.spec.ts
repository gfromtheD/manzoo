import { expect, test } from "@playwright/test";
import { DEFAULT_NEXT, safeNextPath } from "../../lib/auth/safe-next";

const ORIGIN = "https://manzoo.vercel.app";

test("acepta rutas de la propia web, con su consulta", () => {
  expect(safeNextPath("/mi-espacio?tab=listas", ORIGIN)).toBe("/mi-espacio?tab=listas");
});

test("sin destino va a los perfiles", () => {
  expect(safeNextPath(null, ORIGIN)).toBe(DEFAULT_NEXT);
  expect(safeNextPath("", ORIGIN)).toBe(DEFAULT_NEXT);
});
