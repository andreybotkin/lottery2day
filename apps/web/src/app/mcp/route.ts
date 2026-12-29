import { createMcpHandler } from "@modelcontextprotocol/server";
import { createAssistantServer } from "@/features/assistants/server";

const handler = createMcpHandler(createAssistantServer, {
  maxRequestBodySize: 64 * 1024,
  maxSubscriptions: 0, // Nothing here changes while an assistant waits.
});

const serve = (request: Request) => handler.fetch(request);

/** The Model Context Protocol: AI assistants read the public data of the site here. */
export { serve as GET, serve as POST, serve as DELETE };
