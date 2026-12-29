import { sql } from "./db.js";
import { createDemoState } from "./demo-data.js";
import { sanitizeState } from "./validate-state.js";

export async function loadState(ownerKey) {
  const rows = await sql("select payload from budget_state where owner_key = $1", [
    ownerKey
  ]);
  if (rows.length === 0) {
    const seeded = createDemoState();
    await saveState(ownerKey, seeded);
    return seeded;
  }
  const payload = rows[0].payload;
  return typeof payload === "string" ? JSON.parse(payload) : payload;
}

export async function saveState(ownerKey, payload) {
  const clean = sanitizeState(payload);
  await sql(
    `insert into budget_state (owner_key, payload, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (owner_key)
     do update set payload = excluded.payload, updated_at = now()`,
    [ownerKey, JSON.stringify(clean)]
  );
  return clean;
}
