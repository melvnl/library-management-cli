import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type { CommandHandler } from "./command-handler.js";

const PROMPT = "$ ";

export interface ReplOptions {
  input: Readable;
  output: Writable;
  handler: CommandHandler;
  // A-1: a prompt only for a person at a terminal; piped input gets output lines only.
  interactive: boolean;
}

export async function runRepl({ input, output, handler, interactive }: ReplOptions): Promise<void> {
  const lines = createInterface({
    input,
    crlfDelay: Number.POSITIVE_INFINITY,
    terminal: interactive,
    ...(interactive ? { output } : {}),
  });
  lines.setPrompt(PROMPT);
  promptIf(interactive, lines);

  for await (const line of lines) {
    if (isCommandLine(line)) {
      output.write(handler.execute(line).map((outputLine) => `${outputLine}\n`).join(""));
    }
    if (handler.exitRequested) {
      break;
    }
    promptIf(interactive, lines);
  }
  // Closing readline only pauses a TTY stdin, which keeps the process alive after `exit`.
  input.destroy();
}

// A-2: blank lines and "#" section markers from the S1-6 transcript are skipped silently.
function isCommandLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed !== "" && !trimmed.startsWith("#");
}

function promptIf(interactive: boolean, lines: ReturnType<typeof createInterface>): void {
  if (interactive) {
    lines.prompt();
  }
}
