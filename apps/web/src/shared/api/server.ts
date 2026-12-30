import "server-only";
import { cache } from "react";
import type { Locale } from "@/shared/i18n/routing";
import type {
  Article,
  ArticleSummary,
  Draw,
  DrawPage,
  Edge,
  Forecast,
  Model,
  ModelBoard,
  ModelHistory,
  Statistics,
  Target,
  TrainingLog,
} from "./types";

export const engineUrl = () => process.env.ENGINE_URL ?? "http://localhost:8000";

/** Reads from the engine. The engine caches, so every page shows current data. */
async function get<T>(path: string): Promise<T> {
  const found = await find<T>(path);
  if (found === null) throw new Error(`The engine has nothing at ${path}`);
  return found;
}

/** Like `get`, for things that may not exist. */
async function find<T>(path: string): Promise<T | null> {
  const response = await fetch(`${engineUrl()}/api/v1${path}`, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The engine answered ${response.status} to ${path}`);
  return response.json() as Promise<T>;
}

/** The engine takes this from us only. The public API forwards nothing but `GET /api`. */
export async function reportAssistantRequests(requests: readonly object[]): Promise<void> {
  const response = await fetch(`${engineUrl()}/internal/assistant-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requests }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`The engine answered ${response.status} to the log`);
}

export const getForecast = cache(() => get<Forecast>("/forecasts/current"));
export const getDraws = (limit: number, offset = 0) =>
  get<DrawPage>(`/draws?limit=${limit}&offset=${offset}`);
export const getDraw = (heldOn: string) => get<Draw>(`/draws/${heldOn}`);
/** The day of every draw, newest first. */
export const getDrawDates = cache(() => get<string[]>("/draw-dates"));
/** The first draws of the archive have no forecast. */
export const findSealedForecast = (draw: string) => find<Forecast>(`/forecasts/${draw}`);
export const getHistory = (model: Model, target: Target) =>
  get<ModelHistory>(`/models/${model}/history/${target}`);
export const getBoard = (target: Target) => get<ModelBoard>(`/models/${target}`);
export const getEdge = () => get<Edge>("/edge");
/** Newest first. */
export const getArticles = (locale: Locale) => get<ArticleSummary[]>(`/articles?locale=${locale}`);
export const findArticle = cache((slug: string, locale: Locale) =>
  find<Article>(`/articles/${encodeURIComponent(slug)}?locale=${locale}`),
);
export const getStatistics = () => get<Statistics>("/statistics");
export const getTraining = () => get<TrainingLog>("/training");
