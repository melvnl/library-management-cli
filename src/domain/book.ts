export type UserName = string;

export type BookState =
  | { kind: "available" }
  | { kind: "borrowed"; holder: UserName }
  // E-16, E-17: returned to waitlist position 1, handed over at the reservee's next login.
  | { kind: "reserved"; reservee: UserName };

export interface Book {
  readonly title: string;
  state: BookState;
  readonly waitlist: UserName[];
}

export function occupantOf(book: Book): UserName | undefined {
  switch (book.state.kind) {
    case "available":
      return undefined;
    case "borrowed":
      return book.state.holder;
    case "reserved":
      return book.state.reservee;
  }
}
