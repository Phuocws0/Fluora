type Page = { items: { id: string }[]; nextBefore: string | null };

/** Rebuild from the newest page so inserts and deletions are reflected on refresh. */
export async function readLivePages<P extends Page>(
  load: (cursor?: string | null) => Promise<P>,
  depth: number,
) {
  const head = await load();
  const items = new Map<string, P["items"][number]>();
  const visited = new Set<string>();
  let page = head;
  let pagesRead = 1;

  while (true) {
    for (const item of page.items) {
      // A row may move across a page boundary while the two GETs are in flight.
      if (!items.has(item.id)) items.set(item.id, item);
    }
    const cursor = page.nextBefore;
    const hasNext = cursor !== null && cursor !== "" && !visited.has(cursor);
    if (!hasNext || pagesRead >= depth) {
      return { ...head, items: Array.from(items.values()) as P["items"], pagesRead, nextBefore: hasNext ? cursor : null };
    }
    visited.add(cursor);
    page = await load(cursor);
    pagesRead++;
  }
}
