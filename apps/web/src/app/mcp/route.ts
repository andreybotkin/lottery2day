import { createMcpHandler } from "@modelcontextprotocol/server";
import { after } from "next/server";
import { logExchange } from "@/features/assistants/log";
import { createAssistantServer } from "@/features/assistants/server";

const TOO_LARGE = 413;

const handler = createMcpHandler(createAssistantServer, {
  maxRequestBodySize: 64 * 1024,
  maxSubscriptions: 0, // Nothing here changes while an assistant waits.
});

async function serve(request: Request): Promise<Response> {
  if (request.method !== "POST") return handler.fetch(request);
  const began = performance.now();
  const asked = request.clone();
  const response = await handler.fetch(request);
  // The assistant does not wait for the log.
  if (response.status !== TOO_LARGE) after(logExchange(asked, response.clone(), began));
  return response;
}

/** The Model Context Protocol: AI assistants read the public data of the site here. */
export { serve as GET, serve as POST, serve as DELETE };
