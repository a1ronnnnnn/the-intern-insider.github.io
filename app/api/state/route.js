import { json, ownerKey, requireViewer } from "../../../lib/auth.js";
import { loadState, saveState } from "../../../lib/store.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  try {
    const state = await loadState(ownerKey(identity));
    return json({ state });
  } catch (error) {
    return json({ error: "Could not load budget." }, 500);
  }
}

export async function PUT(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON." }, 400);
  }

  try {
    const state = await saveState(ownerKey(identity), body.state ?? body);
    return json({ state });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save budget.";
    const status = /invalid|too many/i.test(message) ? 400 : 500;
    return json({ error: message }, status);
  }
}
