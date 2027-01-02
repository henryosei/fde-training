import { query } from "@/lib/db";

// What one address may send, and all of them together. The second one caps the
// bill when someone uses many addresses, but they can then also use it up for
// everyone until it resets. An office often shares one address.
export const perAddress = { max: 20, seconds: 60 };
export const perDay = { max: 500, seconds: 24 * 60 * 60 };

/**
 * Counts a message from this address, to the chat or to /api/generate. Returns
 * 0 if it may go on, or else the seconds to wait. In the database, because
 * instances share no memory.
 */
export async function limitChat(address: string): Promise<number> {
  return (
    // First, so that a refused message does not count for everyone.
    (await count(`chat:address:${address}`, perAddress)) ||
    (await count("chat:everyone", perDay))
  );
}

// ponytail: a fixed window, so up to twice the maximum fits around a reset. Use
// a sliding window if that matters.
async function count(
  key: string,
  { max, seconds }: { max: number; seconds: number },
): Promise<number> {
  // One statement, so that messages at the same moment cannot share a number.
  const [row] = await query<{ count: number; wait: number }>(
    `insert into rate_limits as r (key, count, resets_at)
     values ($1, 1, now() + $2::int * interval '1 second')
     on conflict (key) do update set
       count = case when r.resets_at <= now() then 1 else r.count + 1 end,
       resets_at = case when r.resets_at <= now()
         then excluded.resets_at else r.resets_at end
     returning count, ceil(extract(epoch from resets_at - now()))::int as wait`,
    [key, seconds],
  );
  // At the start of a window, so that addresses are not kept for long.
  if (row.count === 1) {
    await query(
      `delete from rate_limits where key in (
         select key from rate_limits where resets_at <= now()
         for update skip locked
       )`,
    );
  }
  return row.count > max ? Math.max(row.wait, 1) : 0;
}

/**
 * Vercel replaces this header with the address that connected. On a host that
 * only adds to it, a visitor can write the first part, so change this there.
 */
export function addressOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0].trim() || "unknown";
}

/** Seconds in words, such as "2 minutes". Rounds up. */
export function duration(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "a minute" : `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}
