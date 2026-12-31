/**
 * The idempotency key sent with an order. The same submission sent again (a double press, or a retry after the reply was lost)
 * keeps its key, so it places one order. Anything different, such as another cart or address, gets a new key, and so does the
 * next order after one has been placed.
 */
export function createSubmissionKeys(newId: () => string = () => crypto.randomUUID()) {
  let last: { content: string; key: string } | null = null;
  return {
    keyFor(fd: FormData) {
      const content = JSON.stringify([...fd.entries()].filter(([name]) => name !== "idempotencyKey" && !name.startsWith("$")));
      if (last?.content !== content) last = { content, key: newId() };
      return last.key;
    },
    /** Call once an order is saved. */
    done() {
      last = null;
    },
  };
}

/** The checkout page's keys. Shared with the order status page, which finishes with a key once the order is paid. */
export const orderKeys = createSubmissionKeys();
