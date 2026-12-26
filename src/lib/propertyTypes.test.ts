import { describe, expect, it } from "vitest";
import { BIEN_TYPES } from "@/types/property";
import { TYPE_LABELS } from "@/lib/labels";
import { typeName } from "@/lib/propertyI18n";

describe("property types", () => {
  it("retains the existing categories and adds Bureau", () => {
    expect(BIEN_TYPES).toEqual(["villa", "appartement", "riad", "maison", "terrain", "bureau"]);
    expect(TYPE_LABELS.bureau).toBe("Bureau");
  });
  it("localizes Bureau for all site languages", () => {
    expect(typeName("bureau", "fr")).toBe("Bureau");
    expect(typeName("bureau", "en")).toBe("Office");
    expect(typeName("bureau", "es")).toBe("Oficina");
  });
});
