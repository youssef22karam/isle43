// Marine life inspect overlay contract (src/isle/fish/FishLife.js).
// Fishes are placed autonomously in their native habitats by the world; the UI exposes only Freeze & Look.
export type FishInspect = {
  uid: number;
  name: string;
  sci: string;
  lenM: number;
  weightKg?: number;
  sizeTier?: string;
  sizeLabel?: string;
  zone?: string;
  zoneLabel?: string;
  view: string;
  motion: boolean;
  lamp: boolean;
  swim: string;
};

export type FishState = {
  version: number;
  hasFish: boolean;
  count: number;
  frozen: boolean;
  inspect: FishInspect | null;
};

export type BakeSummary = {
  atlasBaked: number;
  atlasTotal: number;
  randomBaked: number;
  randomTarget: number;
  totalBaked: number;
  totalBytes: number;
  preset: "full" | "turbo" | string;
  createdAt: number;
  mountedOnly: boolean;
  ready: boolean;
  complete: boolean;
};

export type FishApi = {
  state(): FishState;
  freeze(uid: number | "all", on: boolean): void;
  nearest(): number | null;
  inspect(uid: number | null): void;
  setView(name: string): void;
  orbitBy(dx: number, dy: number): void;
  dolly(k: number): void;
  setMotion(on: boolean): void;
  setLamp(on: boolean): void;
  strike(): void;
};

export function getFish(): FishApi | null {
  const app = (window as unknown as { __islands?: { fish?: FishApi } }).__islands;
  return app?.fish ?? null;
}

export const fishLength = (m: number) =>
  m >= 1 ? `${m.toFixed(m >= 10 ? 0 : 1)} m` : `${Math.max(1, Math.round(m * 100))} cm`;

export function fishWeight(kg?: number): string {
  if (!kg || !Number.isFinite(kg) || kg <= 0) return "";
  if (kg < 1) return `${Math.max(1, Math.round(kg * 1000))} g`;
  if (kg < 20) return `${kg.toFixed(1)} kg`;
  return `${Math.round(kg).toLocaleString("en-US")} kg`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// How each swimming mode moves (engine/types.ts SwimSpec.mode).
export const SWIM_LABEL: Record<string, string> = {
  carangiform: "tail-driven cruiser",
  subcarangiform: "body-and-tail swimmer",
  thunniform: "stiff-bodied sprinter",
  anguilliform: "eel-like undulator",
  ostraciiform: "rigid body, sculling tail",
  labriform: "rows with its pectorals",
  rajiform: "flies on its wings",
  syngnathiform: "upright fin flutterer",
  selachian: "shark sweep",
  still: "sit-and-wait",
  ornate: "slow display swimmer",
};
