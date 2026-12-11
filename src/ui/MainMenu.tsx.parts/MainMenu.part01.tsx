import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
// @ts-ignore -- plain JS module (does NOT load islands-main.js or WebGPU)
import { fishBakeStore, getRecommendedThreads, getMaxThreads, DEFAULT_RANDOM_COUNT, ATLAS_COUNT } from "../isle/fish/FishBakeStore.js";
import { formatBytes, type BakeSummary } from "./fish";

type BakeProgress = {
  phase: "starting" | "baking" | "saving" | "done" | "cancelled";
  done: number;
  total: number;
  atlasDone: number;
  atlasTotal: number;
  randomDone: number;
  randomTotal: number;
  failed: number;
  totalBytes: number;
  elapsed: number;
  rate: number;
  eta: number | null;
  threads: number;
  workerLabels: string[];
  recent: string[];
  wakeActive: boolean;
  usingWorkers: boolean;
};

type TransferState = {
  mode: "export" | "import";
  done: number;
  total: number;
  bytes: number;
  totalBytes?: number;
  label: string;
};

function fmtTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) return "--:--";
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  }
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function MainMenu({ onPlay }: { onPlay: () => void }) {
  const maxThreads = getMaxThreads();
  const [summary, setSummary] = useState<BakeSummary>(() => fishBakeStore.getSummary());
  const [loadingStore, setLoadingStore] = useState(true);
  const [threads, setThreads] = useState<number>(() => getRecommendedThreads());
  const [preset, setPreset] = useState<"full" | "turbo">("full");
  const [bakeProg, setBakeProg] = useState<BakeProgress | null>(null);
  const [transfer, setTransfer] = useState<TransferState | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    const unsub = fishBakeStore.subscribe((s: BakeSummary) => {
      if (alive) setSummary(s);
    });
    fishBakeStore.init().then((s: BakeSummary) => {
      if (!alive) return;
      setSummary(s);
      setLoadingStore(false);
    });
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  const startBake = useCallback(
    async (resume: boolean) => {
      setNotice(null);
      setConfirmClear(false);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fishBakeStore.bakeAll({
          randomCount: DEFAULT_RANDOM_COUNT,
          threads,
          preset,
          resume,
          signal: ctrl.signal,
          onProgress: (p: BakeProgress) => setBakeProg(p),
        });
        setBakeProg(null);
        if (res.cancelled) {
          setNotice({ kind: "warn", text: `Paused & saved ${res.done} / ${res.total} fishes. You can resume anytime or export what's saved.` });
        } else if (res.failed > 0) {
          setNotice({ kind: "warn", text: `Baked ${res.done} fishes (${formatBytes(res.totalBytes)}). ${res.failed} skipped — tap Resume to retry them.` });
        } else {
          setNotice({ kind: "ok", text: `All ${res.done} fishes cached (${formatBytes(res.totalBytes)})! Every habitat loads instantly.` });
        }
      } catch (e) {
        setBakeProg(null);
        const msg = e instanceof Error ? e.message : String(e);
        setNotice({ kind: "err", text: `Bake stopped: ${msg}. Completed fishes were saved.` });
      } finally {
        abortRef.current = null;
      }
    },
    [threads, preset]
  );

  const cancelBake = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleExport = useCallback(async () => {
    setNotice(null);
    setConfirmClear(false);
    setTransfer({ mode: "export", done: 0, total: summary.totalBaked, bytes: 0, label: "Preparing pack…" });
    try {
      const res = await fishBakeStore.exportPack({
        onProgress: (p: { done: number; total: number; bytes: number; label: string }) =>
          setTransfer({ mode: "export", done: p.done, total: p.total, bytes: p.bytes, totalBytes: summary.totalBytes, label: p.label }),
      });
      setTransfer(null);
      if (!res.cancelled) {
        setNotice({ kind: "ok", text: `Exported ${res.count} fishes (${formatBytes(res.bytes)}) as ${res.filename}.` });
      }
    } catch (e) {
      setTransfer(null);
      setNotice({ kind: "err", text: `Export failed: ${e instanceof Error ? e.message : String(e)}` });
    }
  }, [summary.totalBaked, summary.totalBytes]);

  const handleImportFile = useCallback(async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    setNotice(null);
    setConfirmClear(false);
    setTransfer({ mode: "import", done: 0, total: 1, bytes: 0, totalBytes: file.size, label: file.name });
    try {
      const res = await fishBakeStore.importPack(file, {
        onProgress: (p: { done: number; total: number; bytes: number; totalBytes: number; label: string }) =>
          setTransfer({ mode: "import", ...p }),
      });
      setTransfer(null);
      if (res.mountedOnly) {
        setNotice({
          kind: "warn",
          text: `Mounted ${res.count} fishes (${formatBytes(res.bytes)}) directly from file for instant habitats this session (browser storage quota was full).`,
        });
      } else {
        setNotice({ kind: "ok", text: `Imported ${res.count} fishes (${formatBytes(res.bytes)}) and saved on device. Habitats are ready!` });
      }
    } catch (e) {
      setTransfer(null);
      setNotice({ kind: "err", text: `Import failed: ${e instanceof Error ? e.message : String(e)}` });
    }
  }, []);

  const handleClear = useCallback(async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    await fishBakeStore.clear();
    setNotice({ kind: "ok", text: "Cleared baked fish cache from device storage." });
  }, [confirmClear]);

  const totalTarget = ATLAS_COUNT + DEFAULT_RANDOM_COUNT;
  const isPartial = summary.totalBaked > 0 && !summary.complete;
  const isBaking = bakeProg !== null;
  const isBusy = isBaking || transfer !== null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[70] flex flex-col overflow-y-auto overscroll-contain text-[#e8f2f8]"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 8%, #184260 0%, #0d2538 42%, #07131e 100%)",
      }}
    >
      {/* Lightweight atmospheric caustic light shafts (pure CSS, zero WebGPU cost) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="isle-ray-a absolute -top-24 left-[14%] h-[125%] w-[34%]"
          style={{
            background: "linear-gradient(180deg, rgba(116,204,248,0.22) 0%, rgba(46,127,184,0.06) 52%, transparent 88%)",
          }}
        />
        <div
          className="isle-ray-b absolute -top-20 right-[12%] h-[120%] w-[28%]"
          style={{
            background: "linear-gradient(180deg, rgba(130,224,230,0.18) 0%, rgba(30,108,160,0.04) 55%, transparent 90%)",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-44"
          style={{
            background: "linear-gradient(0deg, rgba(4,10,16,0.75) 0%, transparent 100%)",
          }}
        />
      </div>

      {/* Hidden file picker for .islefish import */}
      <input
        ref={fileRef}
        type="file"
        accept=".islefish,application/octet-stream,*/*"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Full-screen Multi-Core Baking Loading Screen */}
      {isBaking && bakeProg && (
        <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[600px] flex-col justify-center px-5 py-8">
          <div className="rounded-3xl border border-[rgba(148,205,236,0.3)] bg-[rgba(7,18,29,0.92)] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7ccaf4]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#4ade80]" />
                  {bakeProg.phase === "saving"
                    ? "Saving Manifest…"
                    : bakeProg.usingWorkers
                      ? `Parallel Bake · ${bakeProg.threads} CPU Cores`
                      : "Baking Fishes…"}
                </div>
                <h2 className="mt-1.5 text-[22px] font-bold tracking-tight text-white">
                  {bakeProg.done} / {bakeProg.total}{" "}
                  <span className="text-[14px] font-medium text-white/55">fishes baked</span>
                </h2>
              </div>
              <div className="text-right font-mono text-[26px] font-bold leading-none tabular-nums text-[#7ccaf4]">
                {Math.min(100, Math.round((bakeProg.done / Math.max(1, bakeProg.total)) * 100))}%
              </div>
            </div>

            {/* Main Progress Bar */}
            <div className="relative mt-4 h-3.5 overflow-hidden rounded-full border border-white/10 bg-black/40">
              <div
                className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#2574ab] via-[#3fa0de] to-[#74d3f7] transition-[width] duration-150"
                style={{ width: `${Math.min(100, (bakeProg.done / Math.max(1, bakeProg.total)) * 100)}%` }}
              >
                <div className="isle-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              </div>
            </div>

            {/* Phase Breakdown: Atlas vs 400 Random */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-white/70">Atlas Species</span>
                  <span className="font-mono tabular-nums text-[#8fd0f5]">
                    {bakeProg.atlasDone}/{bakeProg.atlasTotal}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#5fb6ea] transition-[width] duration-150"
                    style={{ width: `${Math.min(100, (bakeProg.atlasDone / Math.max(1, bakeProg.atlasTotal)) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-white/70">Random Generated</span>
                  <span className="font-mono tabular-nums text-[#6ee7b7]">
                    {bakeProg.randomDone}/{bakeProg.randomTotal}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#34d399] transition-[width] duration-150"
                    style={{ width: `${Math.min(100, (bakeProg.randomDone / Math.max(1, bakeProg.randomTotal)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Live Metrics Grid */}
            <div className="mt-3 grid grid-cols-4 gap-2 text-center max-[440px]:grid-cols-2">
              <div className="rounded-xl border border-white/8 bg-black/25 px-2 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">Speed</div>
                <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums text-white">
                  {bakeProg.rate > 0 ? `${bakeProg.rate.toFixed(1)}/s` : "…"}
                </div>
              </div>
              <div className="rounded-xl border border-white/8 bg-black/25 px-2 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">ETA</div>
                <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums text-white">
                  {fmtTime(bakeProg.eta)}
                </div>
              </div>
              <div className="rounded-xl border border-white/8 bg-black/25 px-2 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">Elapsed</div>
                <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums text-white">
                  {fmtTime(bakeProg.elapsed)}
                </div>
              </div>
              <div className="rounded-xl border border-white/8 bg-black/25 px-2 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">Pack Size</div>
                <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums text-[#8fd0f5]">
                  {formatBytes(bakeProg.totalBytes)}
                </div>
              </div>
            </div>

            {/* Per-Core Live Worker Status */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-white/45">
                <span>Active Workers ({bakeProg.threads})</span>
                <span>
                  {bakeProg.wakeActive ? "Screen kept awake" : "Keep tab open"}
                  {bakeProg.failed > 0 ? ` · ${bakeProg.failed} skipped` : ""}
                </span>
              </div>
              <div className="grid max-h-[172px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5 max-[420px]:grid-cols-1">
                {bakeProg.workerLabels.map((label, i) => {
                  const active = label !== "Done" && label !== "Idle";
                  return (
                    <div
                      key={i}
                      className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11.5px]"
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          active ? "bg-[#5fb6ea]" : "bg-[#4ade80]/60"
                        }`}
                      />
                      <span className="shrink-0 font-mono text-[10px] text-white/45">C{i + 1}</span>
                      <span className="truncate text-white/85">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recently Finished */}
            {bakeProg.recent.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wider text-white/40">Saved:</span>
                {bakeProg.recent.slice(0, 4).map((name, i) => (
                  <span
                    key={`${name}-${i}`}
                    className="max-w-[140px] truncate rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10.5px] text-white/70"
                  >
                    {name}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-[11px] leading-snug text-white/45">
                Game world stays unloaded so 100% of your phone&apos;s CPU &amp; memory go to baking.
              </p>
              <button
                onClick={cancelBake}
                className="shrink-0 rounded-xl border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-4 py-2.5 text-[12.5px] font-semibold text-[#fde68a] transition-colors hover:bg-[#f59e0b]/25 active:scale-[0.98]"
              >
                Pause &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export / Import Progress Overlay */}
      {!isBaking && transfer && (
        <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[460px] flex-col justify-center px-5 py-8">
          <div className="rounded-3xl border border-[rgba(148,205,236,0.3)] bg-[rgba(7,18,29,0.92)] p-6 shadow-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7ccaf4]">
              {transfer.mode === "export" ? "Exporting Fish Pack" : "Importing Fish Pack"}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <div className="text-[20px] font-bold text-white">
                {transfer.done} / {transfer.total}{" "}
                <span className="text-[13px] font-normal text-white/55">fishes</span>
              </div>
              <div className="font-mono text-[14px] tabular-nums text-[#8fd0f5]">
                {formatBytes(transfer.bytes)}
                {transfer.totalBytes ? ` / ${formatBytes(transfer.totalBytes)}` : ""}
              </div>
            </div>
            <div className="mt-3.5 h-3 overflow-hidden rounded-full border border-white/10 bg-black/40">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2574ab] to-[#68ccf5] transition-[width] duration-150"
                style={{ width: `${Math.min(100, (transfer.done / Math.max(1, transfer.total)) * 100)}%` }}
              />
            </div>
            <div className="mt-2.5 truncate text-[12px] text-white/60">{transfer.label}</div>
          </div>
        </div>
      )}

      {/* Main Menu Home Screen (Game Engine NOT Loaded Yet) */}
      {!isBusy && (
        <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[540px] flex-col justify-center px-5 py-8">
          {/* Brand Header */}
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(140,206,240,0.28)] bg-[rgba(8,22,36,0.65)] px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#9ad3f2]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.5 12c2.6-4.2 6.8-6 11-4.6 1.6.5 3 1.5 4.2 2.8L21.5 7v10l-3.8-3.2c-1.2 1.3-2.6 2.3-4.2 2.8-4.2 1.4-8.4-.4-11-4.6ZM7.5 10.8h.01" />
              </svg>
              Tidewater · Archipelago
            </div>
            <h1 className="mt-3 text-[40px] font-bold tracking-[0.22em] text-white indent-[0.22em] max-[420px]:text-[32px]">
              ISLE 42
            </h1>
            <p className="mt-1 text-[13px] tracking-[0.06em] text-[#a7cce0]">
              Watercolour Islands · Seakelp Reefs · Living Procedural Fishes
            </p>
          </div>

          {/* Primary Enter World Button */}
          <button
            onClick={onPlay}
            className="mt-7 flex h-14 w-full items-center justify-center gap-3 rounded-2xl border border-[#72c6f5]/50 bg-gradient-to-r from-[#236ea3] via-[#2e7fb8] to-[#2b8bc4] px-6 text-[16px] font-bold tracking-wide text-white shadow-[0_12px_32px_rgba(20,96,152,0.45)] transition-all hover:brightness-110 active:scale-[0.985]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 5.2v13.6a1 1 0 0 0 1.53.85l10.6-6.8a1 1 0 0 0 0-1.7L8.53 4.35A1 1 0 0 0 7 5.2Z" />
            </svg>
            <span>Enter World</span>
            {summary.ready && (
              <span className="rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#d6f5ff]">
                {summary.totalBaked} ready
              </span>
            )}
          </button>
          <p className="mt-2 text-center text-[11.5px] text-white/45">
            The 3D world &amp; WebGPU engine stay unloaded until you press Enter World.
          </p>

          {/* Notice Banner */}
          {notice && (
            <div
              className={`mt-4 rounded-2xl border px-4 py-3 text-[12.5px] leading-snug ${
                notice.kind === "ok"
                  ? "border-[#34d399]/40 bg-[#064e3b]/45 text-[#a7f3d0]"
                  : notice.kind === "warn"
                    ? "border-[#f59e0b]/40 bg-[#78350f]/45 text-[#fde68a]"
                    : "border-[#f87171]/45 bg-[#7f1d1d]/50 text-[#fecaca]"
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Pre-Baked Fish Pack Card */}
          <div className="mt-5 rounded-3xl border border-[rgba(155,202,230,0.26)] bg-[rgba(7,18,29,0.82)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold tracking-wide text-white">
                  Instant Fish Pack
                </h2>
                <p className="mt-0.5 text-[12px] text-white/55">
                  Pre-bake all {ATLAS_COUNT} catalogue species + {DEFAULT_RANDOM_COUNT} procedural variants once for instant offline habitats (otherwise cached silently in the background as you explore).
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider ${
                  loadingStore
                    ? "border-white/15 bg-white/5 text-white/50"
                    : summary.complete
                      ? "border-[#34d399]/45 bg-[#10b981]/20 text-[#6ee7b7]"
                      : summary.ready
                        ? "border-[#5fb6ea]/45 bg-[#2e7fb8]/25 text-[#9ad9fa]"
                        : "border-white/15 bg-white/5 text-white/55"
                }`}
              >
                {loadingStore
                  ? "Checking…"
                  : summary.complete
                    ? "Ready"
                    : summary.mountedOnly
                      ? "Mounted"
                      : summary.ready
                        ? "Partial"
                        : "Empty"}
              </span>
            </div>

            {/* Pack Status Counters */}
            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">Atlas</div>
                <div className="mt-0.5 font-mono text-[14px] font-bold tabular-nums text-white">
                  {summary.atlasBaked}
                  <span className="text-[11px] font-normal text-white/40">/{summary.atlasTotal}</span>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">Random</div>
                <div className="mt-0.5 font-mono text-[14px] font-bold tabular-nums text-white">
                  {summary.randomBaked}
                  <span className="text-[11px] font-normal text-white/40">/{DEFAULT_RANDOM_COUNT}</span>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="text-[10px] uppercase tracking-wider text-white/45">Size</div>
                <div className="mt-0.5 font-mono text-[14px] font-bold tabular-nums text-[#8fd0f5]">
                  {formatBytes(summary.totalBytes)}
                </div>
              </div>
            </div>

            {/* Bake Action Button(s) */}
            <div className="mt-4 flex flex-col gap-2">
              <button
                onClick={() => void startBake(isPartial)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#5fb6ea]/45 bg-[#194c72] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#205d8a] active:scale-[0.99]"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />
                </svg>
                <span>
                  {isPartial
                    ? `Resume Baking (${summary.totalBaked} / ${totalTarget})`
                    : summary.complete
                      ? `Re-bake All ${ATLAS_COUNT} + ${DEFAULT_RANDOM_COUNT} Random`
                      : `Bake All ${ATLAS_COUNT} + ${DEFAULT_RANDOM_COUNT} Random Fishes`}
                </span>
              </button>

              {isPartial && (
                <button
                  onClick={() => void startBake(false)}
                  className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[12px] font-medium text-white/75 hover:bg-white/10"
                >
                  Start Fresh Bake ({totalTarget} fishes)
                </button>
              )}
            </div>

            {/* Export & Import Row */}
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                onClick={() => void handleExport()}
                disabled={!summary.ready}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/[0.05] px-3 text-[13px] font-semibold text-[#e2f1fa] transition-colors hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                </svg>
                Export .islefish
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/[0.05] px-3 text-[13px] font-semibold text-[#e2f1fa] transition-colors hover:bg-white/12"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                </svg>
                Import .islefish
              </button>
            </div>

            {/* Multi-Core Performance & Quality Controls */}
            <div className="mt-4 border-t border-white/10 pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Thread Slider */}
                <div className="min-w-[170px] flex-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold uppercase tracking-wider text-white/50">
                      CPU Threads
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#8fd0f5]">
                      {threads} / {maxThreads}
                      {threads >= maxThreads ? " MAX" : ""}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={maxThreads}
                    step={1}
                    value={threads}
                    onChange={(e) => setThreads(Number(e.target.value))}
                    aria-label="CPU worker threads"
                    className="mt-1 h-5 w-full cursor-pointer accent-[#3b98d4]"
                  />
                </div>

                {/* Quality Preset */}
                <div className="flex flex-col items-end">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
                    Bake Preset
                  </span>
                  <div className="mt-1 flex overflow-hidden rounded-lg border border-white/15 text-[11.5px] font-semibold">
                    <button
