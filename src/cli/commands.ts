export type Command =
  | { name: "login"; userName: string }
  | { name: "logout" }
  | { name: "add"; title: string }
  | { name: "list" }
  | { name: "borrow"; title: string }
  | { name: "return"; title: string }
  | { name: "waitlist"; title: string }
  | { name: "status" }
  | { name: "exit" };

export type CommandName = Command["name"];

export type ParseResult =
  | { kind: "command"; command: Command }
  | { kind: "unknownCommand"; word: string }
  | { kind: "usage"; commandName: CommandName }
  | { kind: "invalidArgument" };
