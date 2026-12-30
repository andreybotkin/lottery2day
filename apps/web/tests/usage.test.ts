import { describe, expect, it } from "vitest";
import { agentOf, describeRequests } from "@/features/assistants/usage";

const exchange = (question: unknown, reply: unknown, userAgent: string | null = null) =>
  describeRequests({
    question: JSON.stringify(question),
    reply: `event: message\ndata: ${JSON.stringify(reply)}\n\n`,
    userAgent,
    duration: 12.4,
  });
const call = (name: string, args: object) => ({
  jsonrpc: "2.0",
  id: 1,
  method: "tools/call",
  params: { name, arguments: args },
});
const ok = { jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: "{}" }] } };

describe("a request of an assistant", () => {
  it("is noted with its tool, arguments and duration", () => {
    expect(exchange(call("read_tarot", { language: "ru" }), ok, "openai-mcp/1.0.0")).toEqual([
      {
        method: "tools/call",
        tool: "read_tarot",
        arguments: { language: "ru" },
        outcome: "ok",
        duration_ms: 12,
        client: undefined,
        agent: "openai-mcp/1.0.0",
      },
    ]);
  });

  it("is read from plain JSON too", () => {
    const question = JSON.stringify(call("get_results", { limit: 3 }));
    const [noted] = describeRequests({
      question,
      reply: JSON.stringify(ok),
      userAgent: null,
      duration: 1,
    });
    expect(noted).toMatchObject({ arguments: { limit: 3 }, outcome: "ok" });
  });

  it("leaves out what a person may have written", () => {
    const [noted] = exchange(
      call("read_tarot", { question: "Will I marry?", language: "the one I speak at home" }),
      ok,
    );
    expect(noted?.arguments).toEqual({});
    expect(exchange(call("Will I marry?", {}), ok)[0]?.tool).toBeUndefined();
  });

  it("tells a refusal from a failure", () => {
    const refusal = {
      id: 1,
      result: { isError: true, content: [{ type: "text", text: "No draw" }] },
    };
    const failure = { id: 1, error: { code: -32602, message: "Tool Will I marry? not found" } };
    const question = call("get_results", { draw: "2026-12-18" });
    expect(exchange(question, refusal)[0]).toMatchObject({
      outcome: "refused",
      problem: "No draw",
    });
    expect(exchange(question, failure)[0]).toMatchObject({
      outcome: "failed",
      problem: "code -32602",
    });
  });

  it("names the program, on connecting or with every request", () => {
    const clientInfo = { name: "claude-ai", version: "0.1.0" };
    const result = { id: 1, result: {} };
    const greeting = { id: 1, method: "initialize", params: { clientInfo } };
    const modern = {
      id: 1,
      method: "tools/list",
      params: { _meta: { "io.modelcontextprotocol/clientInfo": clientInfo } },
    };
    expect(exchange(greeting, result)[0]?.client).toBe("claude-ai/0.1.0");
    expect(exchange(modern, result)[0]?.client).toBe("claude-ai/0.1.0");
  });

  it("is not noted when it wants no answer or makes no sense", () => {
    expect(exchange({ method: "notifications/initialized" }, "")).toEqual([]);
    expect(
      describeRequests({ question: "{oops", reply: "", userAgent: null, duration: 1 }),
    ).toEqual([]);
  });
});

it("keeps the program of a User-Agent and drops the device", () => {
  expect(agentOf("node")).toBe("node");
  expect(agentOf("Mozilla/5.0 (X11; Linux x86_64) Chrome/140")).toBe("Mozilla/5.0");
  expect(agentOf("Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)")).toBe(
    "ChatGPT-User/1.0",
  );
  expect(agentOf(null)).toBeUndefined();
});
