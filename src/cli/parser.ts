import type { ParseResult } from "./commands.js";

export const MAX_ARGUMENT_LENGTH = 100;

const QUOTE = '"';
// SEC-3: control and format characters could drive the terminal when the argument is echoed back.
const CONTROL_OR_FORMAT_CHARACTER = /[\p{Cc}\p{Cf}]/u;

const COMMANDS_WITHOUT_ARGUMENT = ["logout", "list", "status", "exit"] as const;
const COMMANDS_WITH_ARGUMENT = ["login", "add", "borrow", "return", "waitlist"] as const;

type ArgumentResult = { kind: "argument"; value: string } | { kind: "usage" } | { kind: "invalidArgument" };

export function parseCommand(line: string): ParseResult {
  const trimmed = line.trim();
  const separator = trimmed.search(/\s/);
  const word = separator === -1 ? trimmed : trimmed.slice(0, separator);
  const rest = separator === -1 ? "" : trimmed.slice(separator).trim();

  if (isOneOf(COMMANDS_WITHOUT_ARGUMENT, word)) {
    return rest === "" ? { kind: "command", command: { name: word } } : { kind: "usage", commandName: word };
  }

  if (!isOneOf(COMMANDS_WITH_ARGUMENT, word)) {
    return { kind: "unknownCommand", word };
  }

  const argument = parseArgument(rest);
  if (argument.kind !== "argument") {
    return argument.kind === "usage" ? { kind: "usage", commandName: word } : argument;
  }
  return word === "login"
    ? { kind: "command", command: { name: "login", userName: argument.value } }
    : { kind: "command", command: { name: word, title: argument.value } };
}

// A-5: strip exactly one outer pair of quotes; inner quotes stay part of the name.
function parseArgument(rest: string): ArgumentResult {
  const isQuoted = rest.startsWith(QUOTE);
  if (isQuoted && (rest.length < 2 || !rest.endsWith(QUOTE))) {
    return { kind: "usage" };
  }
  const value = isQuoted ? rest.slice(1, -1).trim() : rest;

  if (value === "") {
    return { kind: "usage" };
  }
  if ([...value].length > MAX_ARGUMENT_LENGTH || CONTROL_OR_FORMAT_CHARACTER.test(value)) {
    return { kind: "invalidArgument" };
  }
  return { kind: "argument", value };
}

function isOneOf<T extends string>(names: readonly T[], word: string): word is T {
  return names.some((name) => name === word);
}
