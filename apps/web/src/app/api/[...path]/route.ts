import { engineUrl } from "@/shared/api/server";

/** The engine is not public: the browser reads from it through this route and cannot write. */
export async function GET(request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  try {
    const response = await fetch(`${engineUrl()}${pathname}${search}`, { cache: "no-store" });
    return new Response(response.body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json({ detail: "The engine is not reachable" }, { status: 503 });
  }
}
