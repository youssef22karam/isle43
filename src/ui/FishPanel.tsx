import { useEffect, useRef, type PointerEvent as RPointerEvent } from "react";
import { SWIM_LABEL, fishLength, fishWeight, type FishApi, type FishInspect } from "./fish";

// (no backdrop blur: always drawn directly over the moving WebGPU canvas)
const chrome = "border border-[rgba(160,200,225,0.32)] bg-[rgba(8,18,28,0.86)] text-[#e8f2f8]";

const VIEWS: [string, string][] = [
  ["side", "Side"],
  ["three", "¾"],
  ["front", "Front"],
  ["portrait", "Head"],
  ["gills", "Gills"],
  ["tail", "Tail"],
  ["top", "Top"],
  ["below", "Below"],
];

const TIER_STYLE: Record<string, string> = {
  juvenile: "border-white/15 bg-white/8 text-white/65",
  prime: "border-[#38bdf8]/40 bg-[#0284c7]/20 text-[#bae6fd]",
  lunker: "border-[#34d399]/45 bg-[#059669]/22 text-[#a7f3d0]",
  trophy: "border-[#fbbf24]/55 bg-[#d97706]/25 text-[#fde68a]",
  legendary: "border-[#f472b6]/60 bg-[#be185d]/28 text-[#fbcfe8]",
};

// Freeze & Look inspect overlay: orbits the held wild fish (solitary or from a living school) at full LOD 0 detail.
export function FishInspectOverlay({ api, info }: { api: FishApi; info: FishInspect }) {
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape") api.inspect(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [api]);

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch.current = 0;
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const p = pts.current.get(e.pointerId);
    if (!p) return;
    if (pts.current.size === 1) api.orbitBy(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX;
    p.y = e.clientY;
    if (pts.current.size === 2) {
      const [a, b] = Array.from(pts.current.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current > 0 && d > 0) api.dolly(pinch.current / d);
      pinch.current = d;
    }
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    pinch.current = 0;
  };

  const btn = "rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors";
  const idle = "text-white/75 hover:bg-white/10";
  const lit = "bg-[#2e7fb8] text-white";
  const wt = fishWeight(info.weightKg);
  const badge = info.sizeTier && info.sizeTier !== "adult" ? TIER_STYLE[info.sizeTier] : null;

  return (
    <>
      <div
        className="pointer-events-auto absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onWheel={(e) => api.dolly(Math.exp(e.deltaY * 0.0012))}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className={`pointer-events-none absolute left-1/2 top-3 max-w-[82vw] -translate-x-1/2 rounded-2xl px-4 py-2 text-center shadow-lg ${chrome}`}>
        <div className="flex items-center justify-center gap-2">
          <span className="truncate text-[14px] font-semibold tracking-wide">{info.name}</span>
          {badge && info.sizeLabel && (
            <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider ${badge}`}>
              {info.sizeLabel}
            </span>
          )}
        </div>
        <div className="truncate text-[11px] text-white/60">
          {info.sci && <><span className="italic">{info.sci}</span> · </>}
          {fishLength(info.lenM)}
          {wt ? ` · ~${wt}` : ""}
          {" · "}
          {SWIM_LABEL[info.swim] ?? info.swim}
          {info.zoneLabel ? ` · ${info.zoneLabel}` : ""}
        </div>
      </div>
      <div className="absolute bottom-4 left-1/2 flex w-max max-w-[96vw] -translate-x-1/2 flex-col items-center gap-2">
        <div className="pointer-events-none rounded-full bg-black/35 px-3 py-1 text-[11px] text-white/70">
          Drag to orbit · scroll or pinch to zoom · Esc when done
        </div>
        <div className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-2xl p-1.5 shadow-xl ${chrome}`}>
          {VIEWS.map(([id, text]) => (
            <button key={id} onClick={() => api.setView(id)} aria-pressed={info.view === id} className={`${btn} ${info.view === id ? lit : idle}`}>
              {text}
            </button>
          ))}
        </div>
        <div className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-2xl p-1.5 shadow-xl ${chrome}`}>
          <button onClick={() => api.setMotion(!info.motion)} aria-pressed={info.motion} title="Swimming, fins, eyes and breathing" className={`${btn} ${info.motion ? lit : idle}`}>
            {info.motion ? "Motion on" : "Motion off"}
          </button>
          <button onClick={() => api.setLamp(!info.lamp)} aria-pressed={info.lamp} title="White light on the fish: no water colour, no murk" className={`${btn} ${info.lamp ? lit : idle}`}>
            Lamp
          </button>
          <button onClick={() => api.strike()} title="A feeding strike" className={`${btn} ${idle}`}>
            Strike
          </button>
          <span className="mx-1 h-5 w-px bg-white/15" />
          <button onClick={() => api.dolly(0.76)} aria-label="Closer" className={`${btn} ${idle}`}>
            +
          </button>
          <button onClick={() => api.dolly(1.29)} aria-label="Farther" className={`${btn} ${idle}`}>
            −
          </button>
          <span className="mx-1 h-5 w-px bg-white/15" />
          <button onClick={() => api.inspect(null)} className={`${btn} bg-white/12 text-white hover:bg-white/20`}>
            Done
          </button>
        </div>
      </div>
    </>
  );
}
