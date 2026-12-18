import { describe, expect, it } from "vitest";
import { CORE_VERSION, SCHEMA_VERSION } from "../src/index.js";

describe("@context-capsule/core", () => {
  it("exports core and schema versions", () => {
    expect(CORE_VERSION).toBe("0.1.0");
    expect(SCHEMA_VERSION).toBe("1.0.0");
  });
});
