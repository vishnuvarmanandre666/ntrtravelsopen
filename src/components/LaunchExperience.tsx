"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import framesMeta from "@/config/frames-meta.json";
import { LAUNCH_CONFIG } from "@/config/launch";
import { soundEngine } from "@/lib/sound";

type StagePhase = "idle" | "playing" | "complete";

interface DrawRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function getFrameUrl(frameIndex: number): string {
  const num = String(frameIndex + framesMeta.startIndex).padStart(framesMeta.padLength, "0");
  return framesMeta.pattern.replace("{index}", num);
}

export function LaunchExperience() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<(HTMLImageElement | null)[]>(new Array(framesMeta.frameCount).fill(null));
  const lastDrawnFrameRef = useRef<number>(-1);
  const currentFrameFloatRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const playStartTimeRef = useRef<number>(0);
  const redirectTimerRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  const [phase, setPhase] = useState<StagePhase>("idle");
  const [loadedCount, setLoadedCount] = useState<number>(0);
  const [firstFrameReady, setFirstFrameReady] = useState<boolean>(false);
  const [drawRect, setDrawRect] = useState<DrawRect>({ x: 0, y: 0, width: 1920, height: 1080 });
  const [hoveredButton, setHoveredButton] = useState<boolean>(false);

  const totalFrames = framesMeta.frameCount;
  const loadPercent = Math.round((loadedCount / totalFrames) * 100);
  const allLoaded = loadedCount >= totalFrames;

  const navigateToDestination = useCallback(() => {
    if (redirectTimerRef.current) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    window.location.href = LAUNCH_CONFIG.destinationUrl;
  }, []);

  // Draw a specific frame index onto the canvas with sharp DPR scaling
  const renderFrame = useCallback(
    (index: number, force = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const clampedIndex = Math.max(0, Math.min(totalFrames - 1, index));

      // Find closest loaded frame backwards if target isn't ready yet
      let targetImg = framesRef.current[clampedIndex];
      let resolvedIndex = clampedIndex;
      if (!targetImg) {
        for (let i = clampedIndex - 1; i >= 0; i--) {
          if (framesRef.current[i]) {
            targetImg = framesRef.current[i];
            resolvedIndex = i;
            break;
          }
        }
      }
      if (!targetImg) return;
      if (!force && resolvedIndex === lastDrawnFrameRef.current) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const targetW = Math.round(vw * dpr);
      const targetH = Math.round(vh * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        canvas.style.width = `${vw}px`;
        canvas.style.height = `${vh}px`;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const viewAspect = vw / vh;
      // Full-bleed cover across all landscape, desktop, laptop & ultrawide screens (zero sidebars)
      const useCover = viewAspect >= 1.12 && viewAspect <= 2.9;

      if (!useCover) {
        // On tall portrait mobile or extreme ultra-wide, paint a soft full-bleed blurred copy behind
        // so there are never flat solid bars around the hero artwork
        const bgScale = Math.max(vw / framesMeta.sourceWidth, vh / framesMeta.sourceHeight) * 1.06;
        const bw = framesMeta.sourceWidth * bgScale;
        const bh = framesMeta.sourceHeight * bgScale;
        const bx = (vw - bw) / 2;
        const by = (vh - bh) / 2;
        ctx.save();
        ctx.filter = "blur(28px) brightness(0.8)";
        ctx.drawImage(targetImg, bx, by, bw, bh);
        ctx.restore();
      } else {
        // Ambient royal-blue fallback
        const bgGrad = ctx.createRadialGradient(
          vw * 0.5,
          vh * 0.35,
          0,
          vw * 0.5,
          vh * 0.5,
          Math.max(vw, vh) * 0.78,
        );
        bgGrad.addColorStop(0, "#2d61a6");
        bgGrad.addColorStop(0.5, "#1e4b8b");
        bgGrad.addColorStop(1, "#14346d");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, vw, vh);
      }

      const scale = useCover
        ? Math.max(vw / framesMeta.sourceWidth, vh / framesMeta.sourceHeight)
        : Math.min(vw / framesMeta.sourceWidth, vh / framesMeta.sourceHeight);

      const dw = framesMeta.sourceWidth * scale;
      const dh = framesMeta.sourceHeight * scale;
      const dx = (vw - dw) / 2;

      // On wider landscape screens, bias slightly downward so empty top sky trims before the skyline
      // (measured logo airplane top is y=226px, keeping generous headroom while framing all monuments)
      const focalY = viewAspect > 1.85 ? 0.54 : 0.5;
      const idealDy = vh * 0.5 - dh * focalY;
      const dy = useCover ? Math.min(0, Math.max(vh - dh, idealDy)) : (vh - dh) / 2;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(targetImg, dx, dy, dw, dh);

      lastDrawnFrameRef.current = resolvedIndex;

      setDrawRect((prev) => {
        if (
          Math.abs(prev.x - dx) < 0.5 &&
          Math.abs(prev.y - dy) < 0.5 &&
          Math.abs(prev.width - dw) < 0.5 &&
          Math.abs(prev.height - dh) < 0.5
        ) {
          return prev;
        }
        return { x: dx, y: dy, width: dw, height: dh };
      });
    },
    [totalFrames],
  );

  // Progressive image preloader: frame 1 first, finale second, then parallel batches
  useEffect(() => {
    mountedRef.current = true;
    soundEngine.setEnabled(true);
    let loaded = 0;

    const loadSingle = (index: number): Promise<void> => {
      if (framesRef.current[index]) return Promise.resolve();
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          if (!mountedRef.current) return resolve();
          framesRef.current[index] = img;
          loaded += 1;
          setLoadedCount(loaded);
          if (index === 0) {
            setFirstFrameReady(true);
            renderFrame(0, true);
          }
          resolve();
        };
        img.onerror = () => {
          if (!mountedRef.current) return resolve();
          loaded += 1;
          setLoadedCount(loaded);
          resolve();
        };
        img.src = getFrameUrl(index);
      });
    };

    const run = async () => {
      await loadSingle(0);
      await loadSingle(totalFrames - 1);
      const remaining: number[] = [];
      for (let i = 1; i < totalFrames - 1; i++) {
        remaining.push(i);
      }
      const batchSize = 8;
      for (let i = 0; i < remaining.length; i += batchSize) {
        if (!mountedRef.current) break;
        const batch = remaining.slice(i, i + batchSize);
        await Promise.all(batch.map((idx) => loadSingle(idx)));
      }
    };

    run();

    return () => {
      mountedRef.current = false;
    };
  }, [renderFrame, totalFrames]);

  // Keep canvas + hitbox aligned on resize
  useEffect(() => {
    const handleResize = () => {
      renderFrame(Math.round(currentFrameFloatRef.current), true);
    };
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, [renderFrame]);

  // Cleanup timers and animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
      soundEngine.stopAll();
    };
  }, []);

  // Play frames 0 -> 191, then redirect straight to https://ntrtravelsnew.vercel.app/
  const triggerLaunch = useCallback(() => {
    if (phase === "playing") return;
    if (phase === "complete") {
      navigateToDestination();
      return;
    }

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (redirectTimerRef.current) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    setPhase("playing");
    currentFrameFloatRef.current = 0;

    const prefersReduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      currentFrameFloatRef.current = totalFrames - 1;
      renderFrame(totalFrames - 1, true);
      setPhase("complete");
      redirectTimerRef.current = window.setTimeout(navigateToDestination, 400);
      return;
    }

    const effectiveFps = framesMeta.fps * LAUNCH_CONFIG.defaultSpeed;
    const durationMs = ((totalFrames - 1) / effectiveFps) * 1000;
    playStartTimeRef.current = performance.now();
    soundEngine.playCeremony(durationMs);

    const tick = (now: number) => {
      const elapsed = now - playStartTimeRef.current;
      const progress = Math.min(1, elapsed / durationMs);
      const frameIdx = Math.round(progress * (totalFrames - 1));

      currentFrameFloatRef.current = frameIdx;
      renderFrame(frameIdx);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentFrameFloatRef.current = totalFrames - 1;
        renderFrame(totalFrames - 1, true);
        setPhase("complete");
        rafRef.current = null;
        redirectTimerRef.current = window.setTimeout(navigateToDestination, LAUNCH_CONFIG.finaleHoldMs);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [navigateToDestination, phase, renderFrame, totalFrames]);

  // Allow Enter / Space to trigger launch
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "Enter") && phase === "idle") {
        e.preventDefault();
        triggerLaunch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, triggerLaunch]);

  // Pixel-exact hitbox over the painted "LAUNCH WEBSITE →" pill button
  const buttonStyle = useMemo<React.CSSProperties>(() => {
    const { x, y, width, height } = framesMeta.launchButton;
    const left = drawRect.x + (x / framesMeta.sourceWidth) * drawRect.width;
    const top = drawRect.y + (y / framesMeta.sourceHeight) * drawRect.height;
    const bw = (width / framesMeta.sourceWidth) * drawRect.width;
    const bh = (height / framesMeta.sourceHeight) * drawRect.height;
    return {
      left: `${left}px`,
      top: `${top}px`,
      width: `${bw}px`,
      height: `${bh}px`,
      borderRadius: `${bh / 2}px`,
    };
  }, [drawRect]);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden royal-ambient-bg">
      <canvas
        ref={canvasRef}
        aria-label={`${LAUNCH_CONFIG.brandName} launch ceremony animation`}
        className="block h-full w-full select-none"
      />

      {/* Initial loading spinner until frame 1 is ready */}
      {!firstFrameReady && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center royal-ambient-bg">
          <div className="mb-5 h-12 w-12 animate-spin rounded-full border-2 border-white/20 border-t-[#f5c451]" />
          <p className="font-display text-lg tracking-wide text-white/90">Preparing Launch…</p>
        </div>
      )}

      {/* Pixel-exact interactive Launch Website button over the artwork button */}
      {firstFrameReady && phase === "idle" && (
        <button
          type="button"
          onClick={triggerLaunch}
          onMouseEnter={() => setHoveredButton(true)}
          onMouseLeave={() => setHoveredButton(false)}
          aria-label="Launch Website"
          style={buttonStyle}
          className="group absolute z-20 cursor-pointer transition-transform duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#f5c451]/80 active:scale-[0.97]"
        >
          <span
            className={`pointer-events-none absolute inset-0 rounded-full border-2 border-white/75 launch-pulse-ring ${
              hoveredButton ? "opacity-100" : "opacity-80"
            }`}
          />
          <span
            className={`pointer-events-none absolute inset-[-2px] rounded-full transition-all duration-300 ${
              hoveredButton
                ? "shadow-[0_0_32px_rgba(245,196,81,0.72),0_0_16px_rgba(255,255,255,0.65)] ring-2 ring-[#f5c451]/85"
                : "shadow-[0_0_18px_rgba(255,255,255,0.3)]"
            }`}
          />
        </button>
      )}

      {/* Keep the painted button directly clickable on the finale frame as well */}
      {firstFrameReady && phase === "complete" && (
        <a
          href={LAUNCH_CONFIG.destinationUrl}
          aria-label="Open Ntravel Website"
          style={buttonStyle}
          className="absolute z-20 cursor-pointer rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-[#f5c451]/80"
        />
      )}

      {/* Subtle preload progress pill only while frames finish buffering */}
      {firstFrameReady && !allLoaded && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-white/15 bg-[#0f2957]/75 px-3.5 py-1.5 text-[11px] font-medium text-white/85 shadow-lg backdrop-blur-md">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#f5c451] to-white transition-all duration-200"
              style={{ width: `${loadPercent}%` }}
            />
          </div>
          <span className="tabular-nums">{loadPercent}% ready</span>
        </div>
      )}
    </main>
  );
}
