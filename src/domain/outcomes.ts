export type AddBookOutcome = { kind: "added" } | { kind: "alreadyRegistered" };

export type BorrowOutcome =
  | { kind: "borrowed" }
  | { kind: "notRegistered" }
  | { kind: "alreadyHeldByYou" }
  | { kind: "notAvailable" };

export type ReturnOutcome = { kind: "returned" } | { kind: "notRegistered" } | { kind: "notBorrowedByYou" };

export type JoinWaitlistOutcome =
  | { kind: "joined"; position: number }
  | { kind: "borrowedBecauseAvailable" }
  | { kind: "notRegistered" }
  | { kind: "alreadyHeldByYou" }
  | { kind: "alreadyQueued"; position: number };

export interface BookListing {
  title: string;
  available: boolean;
}

export interface WaitlistPosition {
  title: string;
  position: number;
}

export interface UserStatus {
  borrowed: string[];
  waitlists: WaitlistPosition[];
}
