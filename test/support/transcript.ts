import { readFileSync } from "node:fs";

const COMMAND_PREFIX = "$ ";

export interface TranscriptStep {
  command: string;
  expected: string[];
}

export interface Transcript {
  steps: TranscriptStep[];
  input: string;
  // The commands with the transcript's "#" and blank lines kept in place (A-2).
  inputWithMarkers: string;
  expectedOutput: string;
}

// S1-6 format: "$ " lines are input; "#" lines and blank lines are section markers; the rest is output.
export function loadTranscript(fixtureUrl: URL): Transcript {
  const raw = readFileSync(fixtureUrl, "utf8");
  const steps: TranscriptStep[] = [];
  const inputWithMarkers: string[] = [];

  for (const line of raw.split("\n")) {
    if (line.startsWith(COMMAND_PREFIX)) {
      steps.push({ command: line.slice(COMMAND_PREFIX.length), expected: [] });
      inputWithMarkers.push(line.slice(COMMAND_PREFIX.length));
    } else if (line.trim() === "" || line.startsWith("#")) {
      inputWithMarkers.push(line);
    } else {
      const current = steps.at(-1);
      if (current === undefined) {
        throw new Error(`output line before any command: ${line}`);
      }
      current.expected.push(line);
    }
  }

  return {
    steps,
    inputWithMarkers: inputWithMarkers.join("\n"),
    input: steps.map((step) => `${step.command}\n`).join(""),
    expectedOutput: steps.flatMap((step) => step.expected.map((line) => `${line}\n`)).join(""),
  };
}
