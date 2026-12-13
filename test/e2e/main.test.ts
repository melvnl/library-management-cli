import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectRoot = fileURLToPath(new URL("../..", import.meta.url));

describe("built app", () => {
  it("T1: exits 0 with empty stdout when stdin is empty", () => {
    const result = spawnSync(process.execPath, ["dist/main.js"], {
      cwd: projectRoot,
      input: "",
      encoding: "utf8",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
  });
});
