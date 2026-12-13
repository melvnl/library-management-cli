import { beforeEach, describe, expect, it } from "vitest";
import { Library } from "../../src/domain/library.js";
import { assertInvariants } from "../support/library-invariants.js";

const GATSBY = "The Great Gatsby";
const ORWELL = "1984";

function libraryWith(titles: string[], users: string[]): Library {
  const library = new Library();
  titles.forEach((title) => library.addBook(title));
  users.forEach((name) => library.registerUser(name));
  return library;
}

describe("Library", () => {
  let library: Library;

  beforeEach(() => {
    library = libraryWith([GATSBY, ORWELL], ["David", "Emma", "Fiona", "George"]);
  });

  describe("catalog", () => {
    it("AC-10: an empty library lists no books", () => {
      expect(new Library().listBooks()).toEqual([]);
    });

    it("AC-11, AC-13: added books are listed available, in the order they were added", () => {
      expect(library.listBooks()).toEqual([
        { title: GATSBY, available: true },
        { title: ORWELL, available: true },
      ]);
    });

    it("AC-12: adding a registered title is rejected and keeps one entry", () => {
      expect(library.addBook(ORWELL)).toEqual({ kind: "alreadyRegistered" });
      expect(library.listBooks().filter((book) => book.title === ORWELL)).toHaveLength(1);
      assertInvariants(library.snapshot());
    });

    it("A-10: titles are case-sensitive", () => {
      expect(library.addBook("the great gatsby")).toEqual({ kind: "added" });
      expect(library.borrow("David", "THE GREAT GATSBY")).toEqual({ kind: "notRegistered" });
    });

    it("A-5: titles keep inner double quotes", () => {
      const title = 'The Book of "Why"';
      expect(library.addBook(title)).toEqual({ kind: "added" });
      expect(library.borrow("David", title)).toEqual({ kind: "borrowed" });
    });
  });

  describe("users", () => {
    it("AC-1, AC-8: registering a name twice keeps one user", () => {
      library.registerUser("David");
      expect(library.snapshot().users.filter((name) => name === "David")).toHaveLength(1);
    });

    it("AC-59: a user named __proto__ behaves like any user", () => {
      library.registerUser("__proto__");
      expect(library.borrow("__proto__", ORWELL)).toEqual({ kind: "borrowed" });
      expect(library.statusOf("__proto__")).toEqual({ borrowed: [ORWELL], waitlists: [] });
      expect(library.statusOf("David")).toEqual({ borrowed: [], waitlists: [] });
      assertInvariants(library.snapshot());
    });
  });

  describe("borrow", () => {
    it("AC-14: borrowing an available book marks it borrowed", () => {
      expect(library.borrow("David", ORWELL)).toEqual({ kind: "borrowed" });
      expect(library.listBooks()[1]).toEqual({ title: ORWELL, available: false });
      expect(library.statusOf("David").borrowed).toEqual([ORWELL]);
      assertInvariants(library.snapshot());
    });

    it("AC-15: borrowing a book held by another user is refused", () => {
      library.borrow("David", ORWELL);
      expect(library.borrow("Emma", ORWELL)).toEqual({ kind: "notAvailable" });
      expect(library.statusOf("David").borrowed).toEqual([ORWELL]);
    });

    it("AC-16: borrowing a book you hold is refused", () => {
      library.borrow("David", ORWELL);
      expect(library.borrow("David", ORWELL)).toEqual({ kind: "alreadyHeldByYou" });
    });

    it("AC-17: borrowing an unregistered title is refused", () => {
      expect(library.borrow("David", "1985")).toEqual({ kind: "notRegistered" });
    });

    it("AC-35: a book reserved for another user is not available", () => {
      library.borrow("David", ORWELL);
      library.joinWaitlist("Emma", ORWELL);
      library.returnBook("David", ORWELL);
      expect(library.borrow("Fiona", ORWELL)).toEqual({ kind: "notAvailable" });
    });
  });

  describe("return", () => {
    it("AC-18: returning a book with no waitlist makes it available", () => {
      library.borrow("David", ORWELL);
      expect(library.returnBook("David", ORWELL)).toEqual({ kind: "returned" });
      expect(library.listBooks()[1]).toEqual({ title: ORWELL, available: true });
      expect(library.statusOf("David").borrowed).toEqual([]);
      assertInvariants(library.snapshot());
    });

    it("AC-19: returning a book another user holds is refused", () => {
      library.borrow("Emma", GATSBY);
      expect(library.returnBook("Fiona", GATSBY)).toEqual({ kind: "notBorrowedByYou" });
      expect(library.statusOf("Emma").borrowed).toEqual([GATSBY]);
    });

    it("AC-20: returning an available book is refused", () => {
      expect(library.returnBook("David", GATSBY)).toEqual({ kind: "notBorrowedByYou" });
    });

    it("AC-17, A-8: returning an unregistered title is refused", () => {
      expect(library.returnBook("David", "1985")).toEqual({ kind: "notRegistered" });
    });

    it("AC-34: returning a book with a waitlist reserves it for position 1 and moves the queue up", () => {
      library.borrow("David", ORWELL);
      library.joinWaitlist("Emma", ORWELL);
      library.joinWaitlist("Fiona", ORWELL);

      expect(library.returnBook("David", ORWELL)).toEqual({ kind: "returned" });

      expect(library.listBooks()[1]).toEqual({ title: ORWELL, available: false });
      expect(library.snapshot().books[1]).toEqual({
        title: ORWELL,
        state: { kind: "reserved", reservee: "Emma" },
        waitlist: ["Fiona"],
      });
      expect(library.statusOf("Emma")).toEqual({ borrowed: [], waitlists: [] });
      expect(library.statusOf("Fiona").waitlists).toEqual([{ title: ORWELL, position: 1 }]);
      assertInvariants(library.snapshot());
    });

    it("the reservee cannot return a book before claiming it", () => {
      library.borrow("David", ORWELL);
      library.joinWaitlist("Emma", ORWELL);
      library.returnBook("David", ORWELL);
      expect(library.returnBook("Emma", ORWELL)).toEqual({ kind: "notBorrowedByYou" });
    });
  });

  describe("waitlist", () => {
    beforeEach(() => {
      library.borrow("David", ORWELL);
    });

    it("AC-30: positions are assigned in join order", () => {
      expect(library.joinWaitlist("Emma", ORWELL)).toEqual({ kind: "joined", position: 1 });
      expect(library.joinWaitlist("Fiona", ORWELL)).toEqual({ kind: "joined", position: 2 });
      assertInvariants(library.snapshot());
    });

    it("AC-31: joining the same waitlist twice reports the current position", () => {
      library.joinWaitlist("Emma", ORWELL);
      expect(library.joinWaitlist("Emma", ORWELL)).toEqual({ kind: "alreadyQueued", position: 1 });
      expect(library.snapshot().books[1]?.waitlist).toEqual(["Emma"]);
    });

    it("AC-32: the holder cannot join the waitlist of their own book", () => {
      expect(library.joinWaitlist("David", ORWELL)).toEqual({ kind: "alreadyHeldByYou" });
      assertInvariants(library.snapshot());
    });

    it("AC-33: joining the waitlist of an available book borrows it", () => {
      expect(library.joinWaitlist("Emma", GATSBY)).toEqual({ kind: "borrowedBecauseAvailable" });
      expect(library.statusOf("Emma")).toEqual({ borrowed: [GATSBY], waitlists: [] });
      expect(library.snapshot().books[0]?.waitlist).toEqual([]);
      assertInvariants(library.snapshot());
    });

    it("AC-17: joining the waitlist of an unregistered title is refused", () => {
      expect(library.joinWaitlist("Emma", "1985")).toEqual({ kind: "notRegistered" });
    });

    it("AC-38: a queued user keeps their moved-up position while the book is reserved", () => {
      library.joinWaitlist("Emma", ORWELL);
      library.joinWaitlist("Fiona", ORWELL);
      library.returnBook("David", ORWELL);
      expect(library.joinWaitlist("Fiona", ORWELL)).toEqual({ kind: "alreadyQueued", position: 1 });
    });

    it("AC-39: a new user can queue for a reserved book", () => {
      library.joinWaitlist("Emma", ORWELL);
      library.returnBook("David", ORWELL);
      expect(library.joinWaitlist("George", ORWELL)).toEqual({ kind: "joined", position: 1 });
    });

    it("the reservee cannot queue again for the book reserved for them", () => {
      library.joinWaitlist("Emma", ORWELL);
      library.returnBook("David", ORWELL);
      expect(library.joinWaitlist("Emma", ORWELL)).toEqual({ kind: "alreadyHeldByYou" });
      assertInvariants(library.snapshot());
    });
  });

  describe("claimReserved", () => {
    it("AC-36: claiming moves the reserved book to the reservee", () => {
      library.borrow("Emma", GATSBY);
      library.borrow("David", ORWELL);
      library.joinWaitlist("Emma", ORWELL);
      library.returnBook("David", ORWELL);

      expect(library.claimReserved("Emma")).toEqual([ORWELL]);
      expect(library.statusOf("Emma").borrowed).toEqual([GATSBY, ORWELL]);
      expect(library.claimReserved("Emma")).toEqual([]);
      assertInvariants(library.snapshot());
    });

    it("AC-37: several reserved books are claimed in catalog order", () => {
      library.borrow("David", ORWELL);
      library.borrow("Fiona", GATSBY);
      library.joinWaitlist("Emma", ORWELL);
      library.joinWaitlist("Emma", GATSBY);
      library.returnBook("David", ORWELL);
      library.returnBook("Fiona", GATSBY);

      expect(library.claimReserved("Emma")).toEqual([GATSBY, ORWELL]);
    });

    it("claiming with nothing reserved changes nothing", () => {
      const before = library.snapshot();
      expect(library.claimReserved("David")).toEqual([]);
      expect(library.snapshot()).toEqual(before);
    });
  });

  describe("statusOf", () => {
    it("AC-40, AC-41, A-16: lists borrowed books and waitlist positions in catalog order", () => {
      library.addBook("Dune");
      library.borrow("David", "Dune");
      library.borrow("David", ORWELL);
      library.borrow("Emma", GATSBY);
      library.joinWaitlist("Fiona", "Dune");
      library.joinWaitlist("George", GATSBY);
      library.joinWaitlist("Fiona", GATSBY);

      expect(library.statusOf("David")).toEqual({ borrowed: [ORWELL, "Dune"], waitlists: [] });
      expect(library.statusOf("Fiona")).toEqual({
        borrowed: [],
        waitlists: [
          { title: GATSBY, position: 2 },
          { title: "Dune", position: 1 },
        ],
      });
    });
  });
});

describe("T-INV: random operation sequences", () => {
  const USERS = ["admin", "David", "Emma", "Fiona", "George"];
  const TITLES = ["A", "B", "C", "D"];
  const SUCCESS = new Set(["added", "borrowed", "returned", "joined", "borrowedBecauseAvailable"]);

  function seededRandom(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state / 2_147_483_648;
    };
  }

  it.each([1, 2, 3, 4, 5])("seed %i: 500 operations keep INV-1..INV-7", (seed) => {
    const random = seededRandom(seed);
    const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
    const library = new Library();
    USERS.forEach((name) => library.registerUser(name));

    for (let step = 0; step < 500; step += 1) {
      const name = pick(USERS);
      const title = pick(TITLES);
      const before = library.snapshot();
      const operation = pick(["add", "borrow", "return", "waitlist", "claim"] as const);

      if (operation === "claim") {
        library.claimReserved(name);
      } else {
        const outcome =
          operation === "add"
            ? library.addBook(title)
            : operation === "borrow"
              ? library.borrow(name, title)
              : operation === "return"
                ? library.returnBook(name, title)
                : library.joinWaitlist(name, title);
        if (!SUCCESS.has(outcome.kind)) {
          expect(library.snapshot(), `INV-7: failed ${operation} at step ${step} changed state`).toEqual(before);
        }
      }

      assertInvariants(library.snapshot());
    }
  });
});
