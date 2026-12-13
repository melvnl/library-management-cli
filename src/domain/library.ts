import { type Book, type BookState, type UserName, occupantOf } from "./book.js";
import type {
  AddBookOutcome,
  BookListing,
  BorrowOutcome,
  JoinWaitlistOutcome,
  ReturnOutcome,
  UserStatus,
} from "./outcomes.js";

export const ADMIN_USERNAME = "admin";

export interface LibrarySnapshot {
  books: { title: string; state: BookState; waitlist: UserName[] }[];
  users: UserName[];
}

// Keyed by user input, so Map/Set rather than plain objects (SEC-4).
// Map iteration follows insertion, which is the catalog order (A-16).
export class Library {
  private readonly books = new Map<string, Book>();
  private readonly users = new Set<UserName>();

  registerUser(name: UserName): void {
    this.users.add(name);
  }

  addBook(title: string): AddBookOutcome {
    if (this.books.has(title)) {
      return { kind: "alreadyRegistered" };
    }
    this.books.set(title, { title, state: { kind: "available" }, waitlist: [] });
    return { kind: "added" };
  }

  listBooks(): BookListing[] {
    return [...this.books.values()].map((book) => ({ title: book.title, available: book.state.kind === "available" }));
  }

  borrow(name: UserName, title: string): BorrowOutcome {
    const book = this.books.get(title);
    if (book === undefined) {
      return { kind: "notRegistered" };
    }
    if (book.state.kind === "available") {
      book.state = { kind: "borrowed", holder: name };
      return { kind: "borrowed" };
    }
    return occupantOf(book) === name ? { kind: "alreadyHeldByYou" } : { kind: "notAvailable" };
  }

  returnBook(name: UserName, title: string): ReturnOutcome {
    const book = this.books.get(title);
    if (book === undefined) {
      return { kind: "notRegistered" };
    }
    if (book.state.kind !== "borrowed" || book.state.holder !== name) {
      return { kind: "notBorrowedByYou" };
    }
    const nextInLine = book.waitlist.shift();
    book.state = nextInLine === undefined ? { kind: "available" } : { kind: "reserved", reservee: nextInLine };
    return { kind: "returned" };
  }

  joinWaitlist(name: UserName, title: string): JoinWaitlistOutcome {
    const book = this.books.get(title);
    if (book === undefined) {
      return { kind: "notRegistered" };
    }
    // A-12: an available book has an empty waitlist (INV-3), so lending it skips nobody.
    if (book.state.kind === "available") {
      book.state = { kind: "borrowed", holder: name };
      return { kind: "borrowedBecauseAvailable" };
    }
    if (occupantOf(book) === name) {
      return { kind: "alreadyHeldByYou" };
    }
    const index = book.waitlist.indexOf(name);
    if (index !== -1) {
      return { kind: "alreadyQueued", position: index + 1 };
    }
    book.waitlist.push(name);
    return { kind: "joined", position: book.waitlist.length };
  }

  claimReserved(name: UserName): string[] {
    const claimed: string[] = [];
    for (const book of this.books.values()) {
      if (book.state.kind === "reserved" && book.state.reservee === name) {
        book.state = { kind: "borrowed", holder: name };
        claimed.push(book.title);
      }
    }
    return claimed;
  }

  statusOf(name: UserName): UserStatus {
    const status: UserStatus = { borrowed: [], waitlists: [] };
    for (const book of this.books.values()) {
      if (book.state.kind === "borrowed" && book.state.holder === name) {
        status.borrowed.push(book.title);
      }
      const index = book.waitlist.indexOf(name);
      if (index !== -1) {
        status.waitlists.push({ title: book.title, position: index + 1 });
      }
    }
    return status;
  }

  snapshot(): LibrarySnapshot {
    return {
      books: [...this.books.values()].map((book) => ({
        title: book.title,
        state: { ...book.state },
        waitlist: [...book.waitlist],
      })),
      users: [...this.users],
    };
  }
}
