import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { chance } from "@/features/oracles/domain/random";
import { ORACLES } from "@/features/oracles/domain/reading";
import { routing } from "@/shared/i18n/routing";
import {
  findSealedForecast,
  getDraw,
  getDrawDates,
  getDraws,
  getForecast,
  getHistory,
  getStatistics,
} from "@/shared/api/server";
import { MODELS, TARGETS } from "@/shared/api/types";
import { noDrawOn, noForecastFor, notYetForecast, type Calendar } from "./absence";
import { DRAWN_GAMES, explainGame, playGame, type DrawnGame, type Outlook } from "./games";
import { howToReadCards, howToReadStick } from "./how-to-read";
import { chooseWording, FORTUNE_LANGUAGES, languageAmong } from "./language";
import { RULES } from "./rules";
import { drawStick } from "./siam-si";
import { readTarot } from "./tarot";

const day = z.iso.date().describe("The day of a draw as YYYY-MM-DD");
const language = languageAmong(routing.locales);
const fortuneLanguage = languageAmong(FORTUNE_LANGUAGES);
const annotations = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };

const reply = (data: Record<string, unknown>) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
});
/** The rules travel with every answer, because an assistant may quote it without its context. */
const answer = (data: Record<string, unknown>) => reply({ notice: RULES, ...data });
const mistake = (text: string) => ({
  content: [{ type: "text" as const, text }],
  isError: true,
});

async function getCalendar(): Promise<Calendar> {
  const [dates, { target_date: next }] = await Promise.all([getDrawDates(), getForecast()]);
  return { dates, next };
}

async function getOutlook(): Promise<Outlook | null> {
  const { target_date: draw, picks } = await getForecast();
  const number = picks.consensus?.first?.[0];
  return number ? { draw, number } : null;
}
/** Dice have nothing to read. */
const HOW_TO_READ: Partial<Record<DrawnGame, (language: string) => string[]>> = {
  tarot: howToReadCards,
  siam_si: howToReadStick,
};
const NO_OUTLOOK = "The forecast for the next draw is not ready yet. Try again later.";

/** Public data and games for AI assistants. Every tool only reads, and none asks about the visitor. */
export function createAssistantServer(): McpServer {
  const server = new McpServer(
    { name: "lottery2day", title: "Lottery2Day", version: "1.0.0" },
    {
      instructions: `read_tarot and draw_siam_si are entertainment of their own and have nothing to do with the lottery. For all other tools: ${RULES.join(" ")}`,
    },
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
      const calendar = await getCalendar();
      if (draw && draw !== calendar.next && !calendar.dates.includes(draw)) {
        const isAhead = draw > (calendar.dates[0] ?? "");
        return mistake(isAhead ? notYetForecast(draw, calendar) : noDrawOn(draw, calendar));
      }
      const forecast = await (draw ? findSealedForecast(draw) : getForecast());
      if (!forecast) {
        const { entries } = await getHistory("consensus", "last2");
        return mistake(noForecastFor(draw!, entries[0]?.held_on));
      }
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
      const calendar = await getCalendar();
      return calendar.dates.includes(draw)
        ? answer({ items: [await getDraw(draw)] })
        : mistake(noDrawOn(draw, calendar));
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

  server.registerTool(
    "read_tarot",
    {
      title: "Tarot reading",
      description:
        "A tarot reading for its own sake, without a lottery number. Lays three cards at random for the past, the present and the future, upright or reversed, and returns what each means together with how to read the three as one story. Entertainment of its own, not connected with the lottery tools. Set language to the one the person speaks. Each call is a new reading, and the cards are not kept. If the person has a question, keep it in the conversation. This tool does not need it.",
      inputSchema: z.object({ language: fortuneLanguage }),
      annotations: { ...annotations, idempotentHint: false },
    },
    async ({ language }) => reply(await readTarot(language, chance)),
  );

  server.registerTool(
    "draw_siam_si",
    {
      title: "Siam Si fortune stick",
      description:
        "A Siam Si fortune for its own sake, without a lottery number. Lets one of the 28 sticks fall from the temple cup, as in many Thai temples, and returns its omen and its fortune together with how to read it. Entertainment of its own, not connected with the lottery tools. Set language to the one the person speaks. Each call is a new stick, and which one fell is not kept. If the person has a question, keep it in the conversation. This tool does not need it.",
      inputSchema: z.object({ language: fortuneLanguage }),
      annotations: { ...annotations, idempotentHint: false },
    },
    async ({ language }) => reply(await drawStick(language, chance)),
  );

  server.registerTool(
    "play_game",
    {
      title: "Play for a lottery number",
      description:
        "For a playful lottery number: draws at random and returns a six-digit number, where each part of it comes from and what it means. tarot: three cards for past, present and future with their meanings. siam_si: one of 28 fortune sticks from the temple cup with its fortune. dice: twelve dice. If the person wants a tarot reading or a fortune and no number, use read_tarot or draw_siam_si instead. Set language to the one the person speaks. Each call is a new draw, and its result is not kept. For the dream, birthday and lucky number games use get_game_rules.",
      inputSchema: z.object({ game: z.enum(DRAWN_GAMES), language }),
      annotations: { ...annotations, idempotentHint: false },
    },
    async ({ game, language }) => {
      const outlook = await getOutlook();
      if (!outlook) return mistake(NO_OUTLOOK);
      const { locale, name, translate } = chooseWording(language, routing.locales);
      const played = await playGame(game, locale, outlook, chance);
      const how_to_read = HOW_TO_READ[game]?.(name);
      return answer({
        ...(how_to_read && { how_to_read }),
        ...(translate && { translate }),
        ...played,
      });
    },
  );

  server.registerTool(
    "get_game_rules",
    {
      title: "Rules of a game",
      description:
        "How one of the six games makes its number, with the tables it needs, such as the dream book with the digits of every dream or the planets of the weekdays, and a worked example. Set language to the one the person speaks. For dream, birthday and lucky_number work the number out yourself from this. There is no tool that takes what the person dreamed or when they were born.",
      inputSchema: z.object({ game: z.enum(ORACLES), language }),
      annotations,
    },
    async ({ game, language }) => {
      const outlook = await getOutlook();
      if (!outlook) return mistake(NO_OUTLOOK);
      const { locale, translate } = chooseWording(language, routing.locales);
      const rules = await explainGame(game, locale, outlook);
      return answer({ ...(translate && { translate }), ...rules });
    },
  );

  return server;
}
