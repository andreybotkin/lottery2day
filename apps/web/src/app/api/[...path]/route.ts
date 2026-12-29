import { engineUrl } from "@/shared/api/server";

const FORWARDED = ["accept", "authorization", "content-type"];
const MAX_BODY_BYTES = 10_000;

/** The engine is not public: the browser reaches it through this route. */
async function forward(request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const headers = new Headers();
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const body = request.method === "POST" ? await request.arrayBuffer() : undefined;
  if (body && body.byteLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  try {
    const response = await fetch(`${engineUrl()}${pathname}${search}`, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });
    return new Response(response.body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json({ detail: "The engine is not reachable" }, { status: 503 });
  }
}

export { forward as DELETE, forward as GET, forward as POST };
