import { expect } from "vitest";
import type { LibrarySnapshot } from "../../src/domain/library.js";

export function assertInvariants(snapshot: LibrarySnapshot): void {
  const titles = snapshot.books.map((book) => book.title);
  expect(new Set(titles).size, "INV-1: titles are unique").toBe(titles.length);

  for (const book of snapshot.books) {
    const { state, waitlist } = book;

    if (state.kind === "available") {
      expect(waitlist, `INV-3: available "${book.title}" has an empty waitlist`).toEqual([]);
    }

    expect(new Set(waitlist).size, `INV-4: no user queued twice for "${book.title}"`).toBe(waitlist.length);

    const occupant = state.kind === "borrowed" ? state.holder : state.kind === "reserved" ? state.reservee : undefined;
    if (occupant !== undefined) {
      expect(waitlist, `INV-5: occupant of "${book.title}" is not in its waitlist`).not.toContain(occupant);
    }

    for (const name of [...waitlist, ...(occupant === undefined ? [] : [occupant])]) {
      expect(snapshot.users, `INV-6: "${name}" is registered`).toContain(name);
    }
  }
}
