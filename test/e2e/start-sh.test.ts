import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadTranscript } from "../support/transcript.js";

const projectRoot = fileURLToPath(new URL("../..", import.meta.url));
const transcript = loadTranscript(new URL("../fixtures/spec-transcript.txt", import.meta.url));

// What a grader's clone needs to run start.sh. Copied because `npm ci` inside the working tree
// would delete the node_modules this test runner is using.
const SHIPPED_ENTRIES = ["package.json", "package-lock.json", "tsconfig.json", "tsconfig.build.json", "start.sh", "src"];
const BUILD_OUTPUT = new Set(["node_modules", "dist"]);
const INSTALL_TIMEOUT_MS = 180_000;

function filesOutsideBuildOutput(root: string, directory = root): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return directory === root && BUILD_OUTPUT.has(entry.name) ? [] : filesOutsideBuildOutput(root, path);
    }
    return [relative(root, path)];
  });
}

describe("start.sh in a fresh copy of the project", () => {
  let cloneDir: string;
  let shippedFiles: string[];

  const runStartSh = (input: string) =>
    spawnSync("./start.sh", { cwd: cloneDir, input, encoding: "utf8", timeout: INSTALL_TIMEOUT_MS });

  beforeAll(() => {
    cloneDir = mkdtempSync(join(tmpdir(), "library-cli-"));
    for (const entry of SHIPPED_ENTRIES) {
      cpSync(join(projectRoot, entry), join(cloneDir, entry), { recursive: true });
    }
    shippedFiles = filesOutsideBuildOutput(cloneDir).sort();
  });

  afterAll(() => {
    rmSync(cloneDir, { recursive: true, force: true });
  });

  it(
    "T-E2E-1, AC-63: installs, builds and replays the S1-6 transcript with only app output on stdout",
    () => {
      const result = runStartSh(transcript.input);

      expect(result.status).toBe(0);
      expect(result.stdout).toBe(transcript.expectedOutput);
    },
    INSTALL_TIMEOUT_MS,
  );

  it(
    "AC-60: a second run starts with no books and no users from the first run",
    () => {
      const firstRun = runStartSh('login admin\nadd "Dune"\nlogout\nlogin David\nborrow "Dune"\n');
      expect(firstRun.stdout).toContain('You borrowed "Dune".');

      const secondRun = runStartSh("login admin\nlist\nlogout\nlogin David\n");

      expect(secondRun.status).toBe(0);
      expect(secondRun.stdout).toBe(
        [
          "Hello, admin!",
          "You have access to library management.",
          "No books are registered",
          "Goodbye, admin!",
          "Hello, David!",
          "You don't have any books borrowed yet.",
          "",
        ].join("\n"),
      );
    },
    INSTALL_TIMEOUT_MS,
  );

  it("AC-64: runs create no files outside node_modules and dist", () => {
    expect(filesOutsideBuildOutput(cloneDir).sort()).toEqual(shippedFiles);
  });
});
