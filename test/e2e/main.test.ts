import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadTranscript } from "../support/transcript.js";

const projectRoot = fileURLToPath(new URL("../..", import.meta.url));
const transcript = loadTranscript(new URL("../fixtures/spec-transcript.txt", import.meta.url));

function runBuiltApp(input: string) {
  return spawnSync(process.execPath, ["dist/main.js"], { cwd: projectRoot, input, encoding: "utf8" });
}

describe("built app", () => {
  it("T1: exits 0 with empty stdout when stdin is empty", () => {
    const result = runBuiltApp("");

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
  });

  it("T-E2E-1, AC-61: piped transcript produces exactly the expected stdout and no prompt", () => {
    const result = runBuiltApp(transcript.input);

    expect(result.stderr).toBe("");
    expect(result.stdout).toBe(transcript.expectedOutput);
    expect(result.status).toBe(0);
  });

  it("AC-70: exit ends the process with code 0 while input remains", () => {
    const result = runBuiltApp("login David\nexit\nlogin Emma\n");

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("Hello, David!\nYou don't have any books borrowed yet.\nGoodbye, David!\n");
  });

  it("AC-62: stdin closing while a user is logged in exits 0 with no extra output", () => {
    const result = runBuiltApp("login David\n");

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("Hello, David!\nYou don't have any books borrowed yet.\n");
  });
});
