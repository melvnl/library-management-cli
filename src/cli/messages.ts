// Every user-visible string. M-* are copied from S1-6 byte for byte (including the missing
// final periods of M-03, M-15, M-16); P-* are the decided messages in docs/ambigous.md section 3.
import type {
  AddBookOutcome,
  BookListing,
  BorrowOutcome,
  JoinWaitlistOutcome,
  ReturnOutcome,
  UserStatus,
} from "../domain/outcomes.js";
import type { CommandName } from "./commands.js";

const USAGE: Record<CommandName, string> = {
  login: "login <name>",
  logout: "logout",
  add: 'add "<book_name>"',
  list: "list",
  borrow: 'borrow "<book_name>"',
  return: 'return "<book_name>"',
  waitlist: 'waitlist "<book_name>"',
  status: "status",
  exit: "exit",
};

export const greeting = (name: string): string => `Hello, ${name}!`;
export const ADMIN_ACCESS = "You have access to library management.";
export const farewell = (name: string): string => `Goodbye, ${name}!`;
export const claimedFromWaitlist = (title: string): string => `You got the book "${title}" from your waitlist`;

export const LOGIN_REQUIRED = "Please login first.";
export const alreadyLoggedIn = (name: string): string =>
  `Sorry, you are already logged in as ${name}. Please logout first.`;
export const ADMIN_ONLY = "Sorry, only admin can add books.";
export const INVALID_ARGUMENT = "Sorry, names must be 1-100 characters without control characters.";
export const unknownCommand = (word: string): string => `Sorry, "${word}" is not a valid command.`;
export const usage = (commandName: CommandName): string => `Usage: ${USAGE[commandName]}`;

const notRegistered = (title: string): string => `Sorry, "${title}" is not registered.`;
const alreadyBorrowed = (title: string): string => `Sorry, you already borrowed "${title}".`;

export function addBookResult(title: string, outcome: AddBookOutcome): string {
  switch (outcome.kind) {
    case "added":
      return `Book "${title}" has been added to the library.`;
    case "alreadyRegistered":
      return `Sorry, "${title}" is already registered.`;
  }
}

export function borrowResult(title: string, outcome: BorrowOutcome): string {
  switch (outcome.kind) {
    case "borrowed":
      return `You borrowed "${title}".`;
    case "notRegistered":
      return notRegistered(title);
    case "alreadyHeldByYou":
      return alreadyBorrowed(title);
    case "notAvailable":
      return `Sorry, "${title}" is currently not available.`;
  }
}

export function returnResult(title: string, outcome: ReturnOutcome): string {
  switch (outcome.kind) {
    case "returned":
      return `You returned "${title}".`;
    case "notRegistered":
      return notRegistered(title);
    case "notBorrowedByYou":
      return `Sorry, you didn't borrow "${title}"`;
  }
}

export function waitlistResult(title: string, outcome: JoinWaitlistOutcome): string {
  switch (outcome.kind) {
    case "joined":
      return `You are added to the wait list of "${title}", your position is ${outcome.position}.`;
    case "borrowedBecauseAvailable":
      return `"${title}" is available, so you borrowed it right away.`;
    case "notRegistered":
      return notRegistered(title);
    case "alreadyHeldByYou":
      return alreadyBorrowed(title);
    case "alreadyQueued":
      return `Sorry, you are already on the wait list of "${title}", your position is ${outcome.position}.`;
  }
}

export function bookList(books: BookListing[]): string[] {
  if (books.length === 0) {
    return ["No books are registered"];
  }
  return books.map((book, index) => `${index + 1}. ${book.title} (${book.available ? "available" : "borrowed"})`);
}

export function statusBlock(status: UserStatus): string[] {
  const borrowed =
    status.borrowed.length === 0
      ? ["You don't have any books borrowed yet."]
      : ["Your borrowed books:", ...status.borrowed.map((title, index) => `${index + 1}. ${title}`)];
  const waitlists =
    status.waitlists.length === 0
      ? []
      : [
          "Your wait lists:",
          ...status.waitlists.map((entry, index) => `${index + 1}. ${entry.title} - position ${entry.position}`),
        ];
  return [...borrowed, ...waitlists];
}
