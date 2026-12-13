import { CommandHandler } from "./cli/command-handler.js";
import { runRepl } from "./cli/repl.js";
import { Library } from "./domain/library.js";

// E-3: all state lives in this one in-memory Library; every process starts empty.
await runRepl({
  input: process.stdin,
  output: process.stdout,
  handler: new CommandHandler(new Library()),
  interactive: process.stdin.isTTY === true,
});
