import type { OracleKind } from "@/shared/api/types";

export const ORACLES = [
  "lucky_number",
  "tarot",
  "dice",
  "siam_si",
  "birthday",
  "dream",
] as const satisfies readonly OracleKind[];

export const slugOf = (kind: OracleKind) => kind.replace("_", "-");
export const oracleFrom = (slug: string) => ORACLES.find((kind) => slugOf(kind) === slug);
