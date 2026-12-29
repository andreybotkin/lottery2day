import { ORACLES, type OracleKind } from "./domain/reading";

export const slugOf = (kind: OracleKind) => kind.replace("_", "-");
export const oracleFrom = (slug: string) => ORACLES.find((kind) => slugOf(kind) === slug);
