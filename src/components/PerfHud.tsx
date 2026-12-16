import { memo, useEffect, useRef } from 'react';
import type { PerfMetricsSnapshot, QQWorldEngine } from '../engine/QQWorldEngine';

interface PerfHudProps {
  engineRef: React.RefObject<QQWorldEngine | null>;
}

function formatTriangles(tris: number): string {
  if (tris >= 1_000_000) return `${(tris / 1_000_000).toFixed(2)}M`;
  if (tris >= 1_000) return `${(tris / 1_000).toFixed(1)}k`;
  return String(tris);
}

/**
 * Opt-in `?perf=1` dev performance HUD.
 * Updates DOM `textContent` directly via refs at 4 Hz (zero React re-renders, zero GC overhead).
 */
export const PerfHud = memo(function PerfHud({ engineRef }: PerfHudProps) {
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const msRef = useRef<HTMLSpanElement | null>(null);
  const callsRef = useRef<HTMLSpanElement | null>(null);
  const trisRef = useRef<HTMLSpanElement | null>(null);
  const dprRef = useRef<HTMLSpanElement | null>(null);
  const memRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const apply = (m: PerfMetricsSnapshot) => {
      if (fpsRef.current) {
        fpsRef.current.textContent = `${m.fps} fps`;
        fpsRef.current.style.color =
          m.fps >= 50 ? '#6ee7b7' : m.fps >= 30 ? '#fcd34d' : '#fca5a5';
      }
      if (msRef.current) msRef.current.textContent = `${m.frameMs.toFixed(1)} ms`;
      if (callsRef.current) callsRef.current.textContent = `${m.drawCalls} calls`;
      if (trisRef.current) trisRef.current.textContent = `${formatTriangles(m.triangles)} tris`;
      if (dprRef.current) dprRef.current.textContent = `${m.dpr.toFixed(2)}x`;
      if (memRef.current) {
        memRef.current.textContent = `${m.frozenMatrices} static · ${m.geometries} geo · ${m.textures} tex`;
      }
    };

    let boundEngine: QQWorldEngine | null = null;
    const attach = () => {
      const eng = engineRef.current;
      if (!eng) return false;
      boundEngine = eng;
      apply(eng.getPerfMetrics());
      eng.setPerfReporter(apply);
      return true;
    };

    let retryTimer = 0;
    if (!attach()) {
      retryTimer = window.setInterval(() => {
        if (attach()) {
          window.clearInterval(retryTimer);
          retryTimer = 0;
        }
      }, 60);
    }

    return () => {
      if (retryTimer) window.clearInterval(retryTimer);
      boundEngine?.setPerfReporter(null);
    };
  }, [engineRef]);

  return (
    <aside
      data-testid="perf-hud"
      aria-label="Performance Monitor"
      className="fixed top-1 left-1/2 -translate-x-1/2 lg:top-auto lg:bottom-2.5 lg:left-3 lg:translate-x-0 z-50 pointer-events-none select-none flex flex-row lg:flex-col lg:items-start items-center gap-x-2 gap-y-0.5 px-2.5 py-1 lg:px-3 lg:py-1.5 rounded-full lg:rounded-xl bg-[#0b1318]/86 border border-[#e6c57a]/30 backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.45)] font-mono text-[10px] leading-tight text-[#e7dec8] whitespace-nowrap"
    >
      <div className="flex items-center gap-1.5">
        <span className="uppercase tracking-wider text-[9px] text-[#e6c57a]/80 font-semibold">
          PERF
        </span>
        <span ref={fpsRef} className="font-semibold text-[#6ee7b7]">
          -- fps
        </span>
        <span className="text-[#e6c57a]/35">·</span>
        <span ref={msRef}>-- ms</span>
        <span className="text-[#e6c57a]/35">·</span>
        <span ref={callsRef}>-- calls</span>
        <span className="text-[#e6c57a]/35">·</span>
        <span ref={trisRef}>-- tris</span>
      </div>
      <div className="hidden sm:flex items-center gap-1.5">
        <span className="text-[#e6c57a]/35 lg:hidden">·</span>
        <span ref={dprRef} className="text-[#93c5fd]">
          --x
        </span>
        <span className="text-[#e6c57a]/35">·</span>
        <span ref={memRef} className="text-[#c7bfa9]">
          -- static · -- geo · -- tex
        </span>
      </div>
    </aside>
  );
});
