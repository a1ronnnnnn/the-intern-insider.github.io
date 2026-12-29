import { requireIdentity } from "../cursor/identity.js";

export async function requireViewer(request) {
  return requireIdentity(request);
}

export function ownerKey(identity) {
  const stage = identity.stage === "preview" ? "preview" : "production";
  return `${identity.sub}|${stage}`;
}

export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" }
  });
}

export function viewerLabel(identity) {
  if (identity.kind === "key") {
    return identity.name || "API key";
  }
  return identity.name || identity.email || "Signed in";
}
