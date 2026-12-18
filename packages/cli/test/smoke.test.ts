import { describe, expect, it } from "vitest";
import { createProgram } from "../src/index.js";

describe("@context-capsule/cli", () => {
  it("creates the CLI program with expected name and version", () => {
    const program = createProgram();
    expect(program.name()).toBe("context-capsule");
    expect(program.version()).toBe("0.1.0");
  });
});
