// Loaded only into disposable acceptance server processes, never imported by app code.
if (process.env.NODE_ENV !== "test" || !process.env.FLUORA_ACCEPTANCE_NOW)
  throw new Error("Acceptance clock requires an explicit test-only timestamp.");
const NativeDate = Date;
const now = NativeDate.parse(process.env.FLUORA_ACCEPTANCE_NOW);
if (!Number.isFinite(now)) throw new Error("Invalid acceptance timestamp.");
globalThis.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
};
