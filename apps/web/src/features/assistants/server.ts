import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  getDraw,
  getDrawDates,
  getDraws,
  getForecast,
  getHistory,
  getSealedForecast,
  getStatistics,
} from "@/shared/api/server";
import { MODELS, TARGETS } from "@/shared/api/types";
import { RULES } from "./rules";

const day = z.iso.date().describe("The day of a draw as YYYY-MM-DD");
const annotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };

/** The rules travel with every answer, because an assistant may quote it without its context. */
const answer = (data: Record<string, unknown>) => ({
  content: [{ type: "text" as const, text: JSON.stringify({ notice: RULES, ...data }) }],
});
const mistake = (text: string) => ({
  content: [{ type: "text" as const, text }],
  isError: true,
});

/** Public data for AI assistants. Every tool only reads, and none asks about the visitor. */
export function createAssistantServer(): McpServer {
  const server = new McpServer(
    { name: "lottery2day", title: "Lottery2Day", version: "1.0.0" },
    { instructions: RULES.join(" ") },
  );

  server.registerTool(
    "get_forecast",
    {
      title: "Forecast for a draw",
      description:
        "The sealed forecast for a draw of the Thai government lottery: five picks of every model for each prize. Without a date, the next draw. A game, not a chance of winning.",
      inputSchema: z.object({ draw: day.optional() }),
      annotations,
    },
    async ({ draw }) => {
      if (draw && draw !== (await getForecast()).target_date) {
        if (!(await getDrawDates()).includes(draw)) return mistake(`There was no draw on ${draw}.`);
      }
      const forecast = await (draw ? getSealedForecast(draw) : getForecast());
      const { target_date, based_on, origin, published_at, seal, picks } = forecast;
      return answer({ target_date, based_on, origin, published_at, seal, picks });
    },
  );

  server.registerTool(
    "get_results",
    {
      title: "Results of draws",
      description:
        "Winning numbers of the Thai government lottery since January 1995. Give a date for all prizes of one draw, or a limit for the latest draws.",
      inputSchema: z.object({
        draw: day.optional(),
        limit: z.int().min(1).max(20).default(1).describe("How many of the latest draws"),
      }),
      annotations,
    },
    async ({ draw, limit }) => {
      if (!draw) return answer({ ...(await getDraws(limit)) });
      const dates = await getDrawDates();
      if (dates.includes(draw)) return answer({ items: [await getDraw(draw)] });
      const before = dates.find((date) => date < draw);
      return mistake(`There was no draw on ${draw}. The draw before it was on ${before ?? "–"}.`);
    },
  );

  server.registerTool(
    "get_track_record",
    {
      title: "Hits and misses of a model",
      description:
        "How often a model named the winning number, next to what blind luck would expect. Simulated and live forecasts count separately.",
      inputSchema: z.object({
        model: z.enum(MODELS).default("consensus"),
        prize: z.enum(TARGETS).default("last2"),
      }),
      annotations,
    },
    async ({ model, prize }) => {
      const { simulated, live, entries } = await getHistory(model, prize);
      return answer({ model, prize, simulated, live, latest: entries.slice(-10) });
    },
  );

  server.registerTool(
    "get_statistics",
    {
      title: "Digit statistics",
      description:
        "How often each digit was drawn at each position since 1995, and tests of whether the lottery is fair. Past frequencies do not change the chances of the next draw.",
      inputSchema: z.object({}),
      annotations,
    },
    async () => answer({ ...(await getStatistics()) }),
  );

  return server;
}
