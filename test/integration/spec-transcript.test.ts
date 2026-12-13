import { PassThrough, Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { CommandHandler } from "../../src/cli/command-handler.js";
import { runRepl } from "../../src/cli/repl.js";
import { Library } from "../../src/domain/library.js";
import { loadTranscript } from "../support/transcript.js";

const transcript = loadTranscript(new URL("../fixtures/spec-transcript.txt", import.meta.url));

async function replay(input: string): Promise<string> {
  const output = new PassThrough();
  const chunks: string[] = [];
  output.on("data", (chunk: Buffer) => chunks.push(chunk.toString("utf8")));
  await runRepl({ input: Readable.from([input]), output, handler: new CommandHandler(new Library()), interactive: false });
  return chunks.join("");
}

describe("S1-6 spec transcript", () => {
  it("T-SPEC-1: output matches the transcript exactly", async () => {
    expect(await replay(transcript.input)).toBe(transcript.expectedOutput);
  });

  it("T-SPEC-2: each command produces its own expected lines", () => {
    const handler = new CommandHandler(new Library());
    for (const [index, step] of transcript.steps.entries()) {
      expect(handler.execute(step.command), `step ${index + 1}: $ ${step.command}`).toEqual(step.expected);
    }
  });

  it("T-SPEC-3, AC-57: commands interleaved with the # and blank lines produce the same output", async () => {
    expect(transcript.inputWithMarkers).toContain("# ---- Test User 1 (David): Normal Borrowing Flow ----");
    expect(await replay(transcript.inputWithMarkers)).toBe(transcript.expectedOutput);
  });

  it("A-1: no prompt is written when not interactive", async () => {
    expect(await replay("login David\n")).toBe("Hello, David!\nYou don't have any books borrowed yet.\n");
  });

  it("AC-70: input after exit is not executed", async () => {
    expect(await replay("login David\nexit\nstatus\nlogin Emma\n")).toBe("Hello, David!\nYou don't have any books borrowed yet.\nGoodbye, David!\n");
  });

  it("handles Windows line endings and a last line without a newline", async () => {
    expect(await replay("login David\r\nstatus")).toBe(
      "Hello, David!\nYou don't have any books borrowed yet.\nYou don't have any books borrowed yet.\n",
    );
  });
});
