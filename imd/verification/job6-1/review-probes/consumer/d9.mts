import type { StoreReader, CanonicalRecord } from "tessera/persistence";
declare const reader: StoreReader;
const row = (await reader.listRevisions(0, 1))[0];
if (row.recordType === "admission-decision") {
  const outcome: string = row.record.disposition.outcome; // discriminated?
}
if (row.recordType === "model") {
  const r: CanonicalRecord = row.record;
  // @ts-expect-error a model row's record must not be an admission decision
  row.record.disposition;
}
// mismatched tag/record pair must not typecheck
// @ts-expect-error
const bad: typeof row = { ...row, recordType: "model", record: { recordType: "admission-decision" } as any as import("tessera/persistence").AdmissionDecisionRecord };
export {};
