import { describe, expect, it } from "vitest";
import catalog from "../public/modules/catalog.json";
import { t } from "../src/locales";

describe("locales", () => {
  it("resolves every module titleKey and descriptionKey from en.json", () => {
    for (const mod of catalog.modules) {
      expect(t(mod.titleKey)).not.toBe(mod.titleKey);
      expect(t(mod.descriptionKey)).not.toBe(mod.descriptionKey);
    }
  });

  it("resolves every control action label", () => {
    for (const key of ["rotateLeft", "rotateRight", "zoomIn", "zoomOut", "stop", "start", "reset"]) {
      expect(t(`controls.${key}`)).not.toBe(`controls.${key}`);
    }
  });
});
