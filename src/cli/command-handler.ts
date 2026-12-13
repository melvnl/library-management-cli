import type { UserName } from "../domain/book.js";
import { ADMIN_USERNAME, type Library } from "../domain/library.js";
import type { Command } from "./commands.js";
import * as messages from "./messages.js";
import { parseCommand } from "./parser.js";

// Turns one input line into output lines. Owns the session: who is logged in, and what they may do.
export class CommandHandler {
  private currentUser: UserName | undefined;
  private exitWasRequested = false;

  constructor(private readonly library: Library) {}

  get exitRequested(): boolean {
    return this.exitWasRequested;
  }

  execute(line: string): string[] {
    const parsed = parseCommand(line);
    switch (parsed.kind) {
      case "command":
        return this.run(parsed.command);
      case "unknownCommand":
        return [messages.unknownCommand(parsed.word)];
      case "usage":
        return [messages.usage(parsed.commandName)];
      case "invalidArgument":
        return [messages.INVALID_ARGUMENT];
    }
  }

  private run(command: Command): string[] {
    if (command.name === "login") {
      return this.login(command.userName);
    }
    if (command.name === "exit") {
      return this.exit();
    }
    const user = this.currentUser;
    if (user === undefined) {
      return [messages.LOGIN_REQUIRED];
    }

    switch (command.name) {
      case "logout":
        this.currentUser = undefined;
        return [messages.farewell(user)];
      case "add":
        return user === ADMIN_USERNAME
          ? [messages.addBookResult(command.title, this.library.addBook(command.title))]
          : [messages.ADMIN_ONLY];
      case "list":
        return messages.bookList(this.library.listBooks());
      case "borrow":
        return [messages.borrowResult(command.title, this.library.borrow(user, command.title))];
      case "return":
        return [messages.returnResult(command.title, this.library.returnBook(user, command.title))];
      case "waitlist":
        return [messages.waitlistResult(command.title, this.library.joinWaitlist(user, command.title))];
      case "status":
        return messages.statusBlock(this.library.statusOf(user));
    }
  }

  // A-19: exit works logged in or out; a logged-in user gets the logout farewell first.
  private exit(): string[] {
    const user = this.currentUser;
    this.currentUser = undefined;
    this.exitWasRequested = true;
    return user === undefined ? [] : [messages.farewell(user)];
  }

  private login(name: UserName): string[] {
    if (this.currentUser !== undefined) {
      return [messages.alreadyLoggedIn(this.currentUser)];
    }
    this.library.registerUser(name);
    this.currentUser = name;

    const claimed = this.library.claimReserved(name);
    // A-3: S1-6 prints the claim line in place of the greeting.
    const opening = claimed.length > 0 ? claimed.map(messages.claimedFromWaitlist) : [messages.greeting(name)];
    const summary = name === ADMIN_USERNAME ? [messages.ADMIN_ACCESS] : messages.statusBlock(this.library.statusOf(name));
    return [...opening, ...summary];
  }
}
