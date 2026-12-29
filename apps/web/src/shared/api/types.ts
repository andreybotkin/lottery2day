import type { components } from "./schema";

type Schemas = components["schemas"];

export type Forecast = Schemas["ForecastOut"];
export type Draw = Schemas["DrawOut"];
export type DrawPage = Schemas["DrawPage"];
export type NumberHistory = Schemas["NumberHistory"];
export type Statistics = Schemas["Statistics"];
export type ModelHistory = Schemas["ModelHistory"];
export type HistoryEntry = Schemas["HistoryEntryOut"];
export type ModelBoard = Schemas["ModelBoard"];
export type Tally = Schemas["Tally"];
export type Skill = Schemas["SkillOut"];
export type TrainingLog = Schemas["TrainingLog"];
export type Lottery = Schemas["LotteryOut"];
export type Reading = Schemas["ReadingOut"];
export type DreamSymbol = Schemas["DreamSymbol"];
export type Standing = Schemas["StandingOut"];
export type Profile = Schemas["ProfileOut"];
export type NewPlayer = Schemas["NewPlayer"];
export type Prize = Schemas["Prize"];
export type OracleKind = Schemas["OracleKind"];

export const TARGETS = ["first", "front3", "last3", "last2"] as const;
/** The same prizes in the order of choice: the likeliest to be hit comes first. */
export const TARGETS_BY_CHANCE = ["last2", "last3", "front3", "first"] as const;
export type Target = (typeof TARGETS)[number];

export const MODELS = [
  "consensus",
  "neural",
  "frequency",
  "hot",
  "overdue",
  "markov",
  "calendar",
  "uniform",
] as const;
export type Model = (typeof MODELS)[number];

export const isTarget = (value: unknown): value is Target =>
  TARGETS.some((target) => target === value);
