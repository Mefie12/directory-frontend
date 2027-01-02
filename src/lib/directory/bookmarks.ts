/**
 * `/api/my_bookmarks` returns bookmarks, each wrapping its listing:
 * `{ data: [{ id, created_at, listing }] }`. Cards are built from the listings.
 */
export function bookmarkedListings<T>(payload: unknown): T[] {
  const data = (payload as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];

  return (data as { listing?: T | null }[]).flatMap((bookmark) =>
    bookmark.listing ? [bookmark.listing] : [],
  );
}
