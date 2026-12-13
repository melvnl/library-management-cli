import { beforeEach, describe, expect, it } from "vitest";
import { CommandHandler } from "../../src/cli/command-handler.js";
import { Library } from "../../src/domain/library.js";

describe("CommandHandler", () => {
  let library: Library;
  let handler: CommandHandler;
  const run = (line: string): string[] => handler.execute(line);

  function session(user: string, ...lines: string[]): void {
    run(`login ${user}`);
    lines.forEach(run);
    run("logout");
  }

  beforeEach(() => {
    library = new Library();
    handler = new CommandHandler(library);
    session("admin", 'add "The Great Gatsby"', 'add "1984"');
  });

  describe("authentication and access", () => {
    it("AC-1: a new user is greeted and told they have no books", () => {
      expect(run("login David")).toEqual(["Hello, David!", "You don't have any books borrowed yet."]);
      expect(library.snapshot().users).toContain("David");
    });

    it("AC-2: admin is greeted with the management line and no status block", () => {
      expect(run("login admin")).toEqual(["Hello, admin!", "You have access to library management."]);
    });

    it("AC-3: logout says goodbye and ends the session", () => {
      run("login David");
      expect(run("logout")).toEqual(["Goodbye, David!"]);
      expect(run("status")).toEqual(["Please login first."]);
    });

    it.each(["list", 'borrow "1984"', 'return "1984"', 'waitlist "1984"', "status", 'add "Dune"', "logout"])(
      "AC-4: %j while logged out asks for a login and changes nothing",
      (line) => {
        const before = library.snapshot();
        expect(run(line)).toEqual(["Please login first."]);
        expect(library.snapshot()).toEqual(before);
      },
    );

    it("AC-5: login while logged in is refused and keeps the session", () => {
      run("login David");
      expect(run("login Emma")).toEqual(["Sorry, you are already logged in as David. Please logout first."]);
      expect(run("logout")).toEqual(["Goodbye, David!"]);
    });

    it("AC-6: a member cannot add books", () => {
      run("login David");
      expect(run('add "Dune"')).toEqual(["Sorry, only admin can add books."]);
      expect(library.listBooks()).toHaveLength(2);
    });

    it("AC-7: Admin with a capital A is not admin", () => {
      run("login Admin");
      expect(run('add "Dune"')).toEqual(["Sorry, only admin can add books."]);
    });

    it("AC-8: a returning user sees their borrowed books at login", () => {
      session("David", 'borrow "1984"');
      expect(run("login David")).toEqual(["Hello, David!", "Your borrowed books:", "1. 1984"]);
    });

    it("AC-21, A-9: admin can borrow and see their status", () => {
      run("login admin");
      expect(run('borrow "1984"')).toEqual(['You borrowed "1984".']);
      expect(run("status")).toEqual(["Your borrowed books:", "1. 1984"]);
    });
  });

  describe("catalog and circulation", () => {
    it("AC-10: list on an empty catalog", () => {
      handler = new CommandHandler(new Library());
      run("login admin");
      expect(run("list")).toEqual(["No books are registered"]);
    });

    it("AC-11, AC-13: add confirms and list numbers books in add order", () => {
      run("login admin");
      expect(run('add "Dune"')).toEqual(['Book "Dune" has been added to the library.']);
      expect(run("list")).toEqual([
        "1. The Great Gatsby (available)",
        "2. 1984 (available)",
        "3. Dune (available)",
      ]);
    });

    it("AC-12: adding a registered title is refused", () => {
      run("login admin");
      expect(run('add "1984"')).toEqual(['Sorry, "1984" is already registered.']);
    });

    it("AC-14: borrowing marks the book borrowed in the list", () => {
      run("login David");
      expect(run('borrow "1984"')).toEqual(['You borrowed "1984".']);
      expect(run("list")).toEqual(["1. The Great Gatsby (available)", "2. 1984 (borrowed)"]);
    });

    it("AC-15: borrowing a book another user holds", () => {
      session("David", 'borrow "1984"');
      run("login Emma");
      expect(run('borrow "1984"')).toEqual(['Sorry, "1984" is currently not available.']);
    });

    it("AC-16: borrowing a book you hold", () => {
      run("login David");
      run('borrow "1984"');
      expect(run('borrow "1984"')).toEqual(['Sorry, you already borrowed "1984".']);
    });

    it.each(["borrow", "waitlist", "return"])("AC-17: %s of an unregistered title", (command) => {
      run("login Emma");
      expect(run(`${command} "1985"`)).toEqual(['Sorry, "1985" is not registered.']);
    });

    it("AC-18: returning makes the book available", () => {
      run("login David");
      run('borrow "1984"');
      expect(run('return "1984"')).toEqual(['You returned "1984".']);
      expect(run("list")).toEqual(["1. The Great Gatsby (available)", "2. 1984 (available)"]);
    });

    it("AC-19, AC-20: returning a book you did not borrow has no final period", () => {
      session("Emma", 'borrow "The Great Gatsby"');
      run("login Fiona");
      expect(run('return "The Great Gatsby"')).toEqual(['Sorry, you didn\'t borrow "The Great Gatsby"']);
      expect(run('return "1984"')).toEqual(['Sorry, you didn\'t borrow "1984"']);
    });
  });

  describe("waitlist", () => {
    beforeEach(() => {
      session("David", 'borrow "1984"');
    });

    it("AC-30: positions are reported in join order", () => {
      session("Emma", 'waitlist "1984"');
      run("login Fiona");
      expect(run('waitlist "1984"')).toEqual(['You are added to the wait list of "1984", your position is 2.']);
    });

    it("AC-31: joining twice reports the current position", () => {
      run("login Emma");
      run('waitlist "1984"');
      expect(run('waitlist "1984"')).toEqual([
        'Sorry, you are already on the wait list of "1984", your position is 1.',
      ]);
    });

    it("AC-32: the holder cannot join their own book's waitlist", () => {
      run("login David");
      expect(run('waitlist "1984"')).toEqual(['Sorry, you already borrowed "1984".']);
    });

    it("AC-33: waitlist on an available book borrows it", () => {
      run("login Emma");
      expect(run('waitlist "The Great Gatsby"')).toEqual([
        '"The Great Gatsby" is available, so you borrowed it right away.',
      ]);
      expect(run("status")).toEqual(["Your borrowed books:", "1. The Great Gatsby"]);
    });

    it("AC-34, AC-36: a returned book goes to position 1, who gets it at login without a greeting", () => {
      session("Emma", 'borrow "The Great Gatsby"', 'waitlist "1984"');
      session("Fiona", 'waitlist "1984"');
      run("login David");
      expect(run('return "1984"')).toEqual(['You returned "1984".']);
      expect(run("list")).toEqual(["1. The Great Gatsby (borrowed)", "2. 1984 (borrowed)"]);
      run("logout");

      expect(run("login Emma")).toEqual([
        'You got the book "1984" from your waitlist',
        "Your borrowed books:",
        "1. The Great Gatsby",
        "2. 1984",
      ]);
      run("logout");

      expect(run("login Fiona")).toEqual([
        "Hello, Fiona!",
        "You don't have any books borrowed yet.",
        "Your wait lists:",
        "1. 1984 - position 1",
      ]);
    });

    it("AC-37: several claimed books print one line each in catalog order", () => {
      session("Fiona", 'borrow "The Great Gatsby"');
      session("Emma", 'waitlist "1984"', 'waitlist "The Great Gatsby"');
      session("David", 'return "1984"');
      session("Fiona", 'return "The Great Gatsby"');

      expect(run("login Emma")).toEqual([
        'You got the book "The Great Gatsby" from your waitlist',
        'You got the book "1984" from your waitlist',
        "Your borrowed books:",
        "1. The Great Gatsby",
        "2. 1984",
      ]);
    });

    it("AC-40: status with only waitlists", () => {
      run("login Fiona");
      run('waitlist "1984"');
      expect(run("status")).toEqual([
        "You don't have any books borrowed yet.",
        "Your wait lists:",
        "1. 1984 - position 1",
      ]);
    });

    it("AC-41: status with borrowed books and no waitlists", () => {
      run("login David");
      expect(run("status")).toEqual(["Your borrowed books:", "1. 1984"]);
    });
  });

  describe("exit", () => {
    it("AC-68: exit while logged in says goodbye and requests exit", () => {
      run("login David");
      expect(handler.exitRequested).toBe(false);
      expect(run("exit")).toEqual(["Goodbye, David!"]);
      expect(handler.exitRequested).toBe(true);
    });

    it("AC-69: exit while logged out prints nothing and requests exit", () => {
      expect(run("exit")).toEqual([]);
      expect(handler.exitRequested).toBe(true);
    });
  });

  describe("input errors", () => {
    beforeEach(() => {
      run("login admin");
    });

    it("AC-52, AC-53: usage errors show the expected form", () => {
      expect(run('borrow "1984')).toEqual(['Usage: borrow "<book_name>"']);
      expect(run("add")).toEqual(['Usage: add "<book_name>"']);
      expect(run("login")).toEqual(["Usage: login <name>"]);
    });

    it("AC-54: an argument to a command that takes none", () => {
      expect(run("list extra")).toEqual(["Usage: list"]);
    });

    it("AC-55: unknown command", () => {
      expect(run("fly")).toEqual(['Sorry, "fly" is not a valid command.']);
    });

    it("AC-56: invalid characters", () => {
      expect(run('add "\u001b[31mRed"')).toEqual([
        "Sorry, names must be 1-100 characters without control characters.",
      ]);
    });

    it("AC-66: a title with inner quotes round-trips through output", () => {
      expect(run('add "The Book of "Why""')).toEqual(['Book "The Book of "Why"" has been added to the library.']);
      expect(run("list")).toContain('3. The Book of "Why" (available)');
      expect(run('borrow The Book of "Why"')).toEqual(['You borrowed "The Book of "Why"".']);
    });
  });
});
