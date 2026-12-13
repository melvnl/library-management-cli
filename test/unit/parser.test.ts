import { describe, expect, it } from "vitest";
import { parseCommand } from "../../src/cli/parser.js";

describe("parseCommand", () => {
  it.each([
    ["login David", { name: "login", userName: "David" }],
    ["logout", { name: "logout" }],
    ['add "1984"', { name: "add", title: "1984" }],
    ["list", { name: "list" }],
    ['borrow "1984"', { name: "borrow", title: "1984" }],
    ['return "1984"', { name: "return", title: "1984" }],
    ['waitlist "1984"', { name: "waitlist", title: "1984" }],
    ["status", { name: "status" }],
    ["exit", { name: "exit" }],
  ])("parses %s", (line, command) => {
    expect(parseCommand(line)).toEqual({ kind: "command", command });
  });

  it("AC-50: quoted and unquoted titles parse to the same title", () => {
    const expected = { kind: "command", command: { name: "add", title: "The Great Gatsby" } };
    expect(parseCommand('add "The Great Gatsby"')).toEqual(expected);
    expect(parseCommand("add The Great Gatsby")).toEqual(expected);
  });

  it("AC-51: a quoted user name may contain spaces", () => {
    expect(parseCommand('login "Mary Jane"')).toEqual({
      kind: "command",
      command: { name: "login", userName: "Mary Jane" },
    });
  });

  it("AC-66: only the outer pair of quotes is removed", () => {
    const expected = { kind: "command", command: { name: "add", title: 'The Book of "Why"' } };
    expect(parseCommand('add "The Book of "Why""')).toEqual(expected);
    expect(parseCommand('add The Book of "Why"')).toEqual(expected);
  });

  it('AC-67: "A" "B" is one literal title and whitespace inside quotes is trimmed', () => {
    expect(parseCommand('add "A" "B"')).toEqual({ kind: "command", command: { name: "add", title: 'A" "B' } });
    expect(parseCommand('add "  Dune  "')).toEqual({ kind: "command", command: { name: "add", title: "Dune" } });
  });

  it("AC-52: an opening quote without a closing quote is a usage error", () => {
    expect(parseCommand('borrow "1984')).toEqual({ kind: "usage", commandName: "borrow" });
    expect(parseCommand('borrow "')).toEqual({ kind: "usage", commandName: "borrow" });
  });

  it.each(["borrow", 'borrow ""', "borrow    ", 'borrow "   "', "login", "add"])(
    "AC-53: %j is a usage error",
    (line) => {
      expect(parseCommand(line)).toMatchObject({ kind: "usage" });
    },
  );

  it.each(["list extra", "status now", "logout David", "exit now"])("AC-54: %j takes no argument", (line) => {
    expect(parseCommand(line)).toMatchObject({ kind: "usage" });
  });

  it.each([
    ["fly", "fly"],
    ["LOGIN admin", "LOGIN"],
    ["Borrow 1984", "Borrow"],
  ])("AC-55: %j is not a valid command", (line, word) => {
    expect(parseCommand(line)).toEqual({ kind: "unknownCommand", word });
  });

  it.each([
    ["ANSI escape", 'add "\u001b[31mRed"'],
    ["bell", "login Da\u0007vid"],
    ["tab inside", "add Du\tne"],
    ["zero-width space", "login admin​"],
    ["101 characters", `add "${"x".repeat(101)}"`],
  ])("AC-56: rejects a name with %s", (_label, line) => {
    expect(parseCommand(line)).toEqual({ kind: "invalidArgument" });
  });

  it("AC-56: accepts exactly 100 characters", () => {
    const title = "x".repeat(100);
    expect(parseCommand(`add "${title}"`)).toEqual({ kind: "command", command: { name: "add", title } });
  });

  it("AC-58: surrounding and repeated whitespace is ignored", () => {
    expect(parseCommand("  login   David  ")).toEqual({ kind: "command", command: { name: "login", userName: "David" } });
  });
});
