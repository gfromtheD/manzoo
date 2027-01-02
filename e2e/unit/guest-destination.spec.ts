import { expect, test } from "@playwright/test";
import { guestDestination } from "../../lib/auth/guest-destination";

const ORIGIN = "https://manzoo.test";
const destination = (next: string) => guestDestination(`?next=${encodeURIComponent(next)}`, ORIGIN);

test.describe("guestDestination", () => {
  test("lleva a la página que se pidió, con sus parámetros", () => {
    expect(destination("/cortos/ratametraje")).toBe("/cortos/ratametraje");
    expect(destination("/buscador?q=terror&orden=a")).toBe("/buscador?q=terror&orden=a");
  });

  test("sin página pedida, o si era la bienvenida, lleva a Inicio", () => {
    expect(guestDestination("", ORIGIN)).toBe("/inicio");
    expect(guestDestination("?login=1", ORIGIN)).toBe("/inicio");
    expect(destination("/")).toBe("/inicio");
    expect(destination("/?next=/cortos")).toBe("/inicio");
  });

  test("no sale de la propia web", () => {
    for (const next of ["https://otra.test/x", "//otra.test/x", "/\\otra.test/x", "/.//otra.test/x", "/\t/otra.test", "javascript:alert(1)"]) {
      expect(destination(next), next).toBe("/inicio");
    }
  });
});
