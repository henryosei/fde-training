import { beforeAll, beforeEach, expect, test } from "vitest";
import { query } from "@/lib/db";
import { limitChat, perAddress, perDay } from "@/lib/rate-limit";

const a = "203.0.113.1";
const b = "203.0.113.2";

const keys = async () =>
  (
    await query<{ key: string }>("select key from rate_limits order by key")
  ).map(({ key }) => key);

const expire = (key: string) =>
  query(
    "update rate_limits set resets_at = now() - interval '1 second' where key = $1",
    [key],
  );

// Starts the database, so that no test waits for it.
beforeAll(async () => {
  await query("select 1");
});

beforeEach(async () => {
  await query("delete from rate_limits");
});

test("lets exactly the maximum through, even at the same moment", async () => {
  const waits = await Promise.all(
    Array.from({ length: perAddress.max + 5 }, () => limitChat(a)),
  );

  expect(waits.filter((wait) => wait === 0)).toHaveLength(perAddress.max);
  for (const wait of waits.filter((wait) => wait > 0)) {
    expect(wait).toBeLessThanOrEqual(perAddress.seconds);
  }
  // Another address is not affected.
  expect(await limitChat(b)).toBe(0);
  // Refused messages did not count for everyone.
  expect(
    await query("select count from rate_limits where key = 'chat:everyone'"),
  ).toEqual([{ count: perAddress.max + 1 }]);
});

test("starts again after the window, and forgets old addresses", async () => {
  await limitChat(a);
  await query("update rate_limits set count = 1000 where key like '%' || $1", [
    a,
  ]);
  expect(await limitChat(a)).toBeGreaterThan(0);

  await expire(`chat:address:${a}`);
  expect(await limitChat(a)).toBe(0);

  await expire(`chat:address:${a}`);
  await limitChat(b);
  expect(await keys()).toEqual([`chat:address:${b}`, "chat:everyone"]);
});

test("refuses everyone once the day's messages are used up", async () => {
  await limitChat(a);
  await query("update rate_limits set count = $1 where key = 'chat:everyone'", [
    perDay.max,
  ]);

  expect(await limitChat(b)).toBeGreaterThan(perAddress.seconds);
});
