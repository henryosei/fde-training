/**
 * Runs in order at startup, on every start. Each entry is one statement that
 * is safe to run again: `create ... if not exists`, `add column if not exists`.
 * To change a table that exists, append a statement instead of editing one.
 */
export const schema: string[] = [
  `create table if not exists requests (
    id text primary key,
    -- The order they were filed in. Two can share a created_at.
    seq bigint generated always as identity,
    title text not null,
    details text not null,
    team text not null,
    priority text not null,
    status text not null,
    created_at timestamptz not null default now()
  )`,
  // What the save_note tool saves.
  `create table if not exists notes (
    id text primary key,
    text text not null,
    created_at timestamptz not null default now()
  )`,
  // How often something happened since its window began. See rate-limit.ts.
  `create table if not exists rate_limits (
    key text primary key,
    count integer not null,
    resets_at timestamptz not null
  )`,
];
