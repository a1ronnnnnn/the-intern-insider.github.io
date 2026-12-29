import { json, requireViewer, viewerLabel } from "../../../lib/auth.js";
import { aiConfigured } from "../../../lib/ai.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  return json({
    aiEnabled: aiConfigured(),
    viewer: {
      name: viewerLabel(identity),
      simulated: Boolean(identity.simulated)
    }
  });
}
