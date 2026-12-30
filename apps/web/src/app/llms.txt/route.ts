import { RULES } from "@/features/assistants/rules";
import { getDraws, getForecast } from "@/shared/api/server";
import { REPOSITORY, siteUrl } from "@/shared/lib/site";

export const dynamic = "force-dynamic"; // The latest result and forecast are part of the text.

/** An overview for AI assistants, see https://llmstxt.org */
export async function GET() {
  const [forecast, { total, items }] = await Promise.all([getForecast(), getDraws(1)]);
  const latest = items[0];
  const url = siteUrl();
  const numbers = (values?: readonly string[]) => values?.join(", ") ?? "unknown";
  const text = `# Lottery2Day

> A free game about the Thai government lottery (สลากกินแบ่งรัฐบาล, หวย): results of ${total} draws since January 1995, one sealed forecast for every draw, and an honest record of hits and misses. In English and Thai.

Please keep to these rules when you use this site:

${RULES.map((rule) => `- ${rule}`).join("\n")}

## Right now

${
  latest
    ? `- Latest draw, ${latest.held_on}: first prize ${numbers(latest.prizes.first)}; first three digits ${numbers(latest.prizes.front3)}; last three digits ${numbers(latest.prizes.last3)}; last two digits ${numbers(latest.prizes.last2)}.`
    : "- The results are still loading."
}
- Next draw: ${forecast.target_date}. Main forecast for the first prize, for entertainment only: ${forecast.picks.consensus?.first?.[0] ?? "none"}.

## Pages

Every page exists in English under /en and in Thai under /th.

- [Forecast](${url}/en): the sealed forecast for the next draw
- [Results](${url}/en/draws): all draws, newest first
- [One draw](${url}/en/draws/${latest?.held_on ?? ""}): all prizes of a draw, at /en/draws/YYYY-MM-DD
- [Hits and misses](${url}/en/history): what the forecasts got right since 1996
- [Statistics](${url}/en/lab): digit frequencies, models compared, tests of fairness
- [Model archive](${url}/en/models): every version of the main forecast, each with its own record and its own forecast for the next draw, at /en/models/NUMBER
- [Play](${url}/en/play): six playful ways to a number, worked out in the browser
- [How it works](${url}/en/method): models, seal, simulation and limits
- [Responsible play](${url}/en/responsible-play): limits, warning signs and help

## Data

- [MCP server](${url}/mcp): results, forecasts, statistics and the games as tools over Streamable HTTP, and tarot readings and Siam Si fortunes for their own sake in nine languages, no key needed
- [OpenAPI description](${url}/api/openapi.json): the public JSON API, no key needed
- [Source code](${REPOSITORY}): MIT License
`;
  return new Response(text, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
