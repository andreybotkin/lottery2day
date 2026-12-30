import { z } from "zod";
import { CLIENT_INFO_META_KEY } from "@modelcontextprotocol/server";

/** What we note about one request of an assistant. Nothing in it points to a person. */
export interface AssistantRequest {
  method: string;
  tool?: string;
  arguments: Record<string, string | number>;
  outcome: "ok" | "refused" | "failed";
  problem?: string;
  duration_ms: number;
  client?: string;
  agent?: string;
}

export interface Exchange {
  /** The body that the assistant sent. */
  question: string;
  /** The body of our answer, JSON or a stream of events. */
  reply: string;
  userAgent: string | null;
  duration: number;
}

const software = z.object({ name: z.string(), version: z.string().optional() });
const request = z.object({
  id: z.union([z.string(), z.number()]),
  method: z.string(),
  params: z
    .object({
      name: z.unknown(),
      arguments: z.record(z.string(), z.unknown()).catch({}),
      clientInfo: software.optional().catch(undefined),
      _meta: z.record(z.string(), z.unknown()).catch({}),
    })
    .partial()
    .catch({}),
});
const response = z.object({
  id: z.union([z.string(), z.number()]),
  error: z.object({ code: z.number() }).optional(),
  result: z
    .object({
      isError: z.boolean().optional(),
      content: z.array(z.object({ text: z.string().optional() })).optional(),
    })
    .optional(),
});

/** The arguments of our tools. An assistant may send others, with words of the person in them. */
const ARGUMENTS = ["draw", "limit", "model", "prize", "language", "game"];
const isWord = (value: unknown): value is string =>
  typeof value === "string" && /^[\w./-]{1,64}$/.test(value);

const knownArguments = (sent: Record<string, unknown> = {}) =>
  Object.fromEntries(
    ARGUMENTS.map((name) => [name, sent[name]] as const).filter(
      (entry): entry is [string, string | number] => isWord(entry[1]) || Number.isInteger(entry[1]),
    ),
  );

const label = (text: string) => text.replace(/[^\x20-\x7e]/g, "").slice(0, 100) || undefined;

/** The program behind a User-Agent header, without the system and device that it also names. */
export const agentOf = (header: string | null) => {
  const named = /compatible; ([\w.-]+(?:\/[\w.-]+)?)/.exec(header ?? "")?.[1];
  return label(named ?? /^[^\s;()]+/.exec(header ?? "")?.[0] ?? "");
};

const parse = (text: string): unknown[] => {
  try {
    return [JSON.parse(text)].flat();
  } catch {
    return [];
  }
};

const messagesIn = (body: string) => {
  const events = body.split(/\r?\n/).filter((line) => line.startsWith("data:"));
  return events.length ? events.flatMap((line) => parse(line.slice(5))) : parse(body);
};

const all = <T>(schema: z.ZodType<T>, messages: unknown[]) =>
  messages.flatMap((message) => schema.safeParse(message).data ?? []);

function judge(answer?: z.infer<typeof response>): Pick<AssistantRequest, "outcome" | "problem"> {
  // The words of a protocol error may repeat what the assistant sent, its code does not.
  if (!answer?.result) {
    return {
      outcome: "failed",
      problem: answer?.error ? `code ${answer.error.code}` : "no answer",
    };
  }
  return answer.result.isError
    ? { outcome: "refused", problem: answer.result.content?.[0]?.text?.slice(0, 300) }
    : { outcome: "ok" };
}

/** Reads an exchange with an assistant. Notifications want no answer and are left out. */
export function describeRequests(exchange: Exchange): AssistantRequest[] {
  const answers = new Map(all(response, messagesIn(exchange.reply)).map((it) => [it.id, it]));
  return all(request, parse(exchange.question)).map(({ id, method, params }) => {
    const client =
      params.clientInfo ?? software.safeParse(params._meta?.[CLIENT_INFO_META_KEY]).data;
    return {
      method: isWord(method) ? method : "unknown",
      tool: method === "tools/call" && isWord(params.name) ? params.name : undefined,
      arguments: knownArguments(params.arguments),
      ...judge(answers.get(id)),
      duration_ms: Math.round(exchange.duration),
      client: client && label([client.name, client.version].filter(Boolean).join("/")),
      agent: agentOf(exchange.userAgent),
    };
  });
}
