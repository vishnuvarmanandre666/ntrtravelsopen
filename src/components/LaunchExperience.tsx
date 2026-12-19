"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import framesMeta from "@/config/frames-meta.json";
import { LAUNCH_CONFIG } from "@/config/launch";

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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const featherCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const blurCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<(HTMLImageElement | null)[]>(new Array(framesMeta.frameCount).fill(null));
  const lastDrawnFrameRef = useRef<number>(-1);
  const currentFrameFloatRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const playStartTimeRef = useRef<number>(0);
  const redirectTimerRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  const [phase, setPhase] = useState<StagePhase>("idle");
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.ceil(LAUNCH_CONFIG.totalLaunchDurationMs / 1000));
  const [launchProgress, setLaunchProgress] = useState<number>(0);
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

      let dx = 0;
      let dy = 0;
      let dw = vw;
      let dh = vh;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (useCover) {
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

        const scale = Math.max(vw / framesMeta.sourceWidth, vh / framesMeta.sourceHeight);
        dw = framesMeta.sourceWidth * scale;
        dh = framesMeta.sourceHeight * scale;
        dx = (vw - dw) / 2;

        // On wider landscape screens, bias slightly downward so empty top sky trims before the skyline
        // (measured logo airplane top is y=226px, keeping generous headroom while framing all monuments)
        const focalY = viewAspect > 1.85 ? 0.54 : 0.5;
        const idealDy = vh * 0.5 - dh * focalY;
        dy = Math.min(0, Math.max(vh - dh, idealDy));

        ctx.drawImage(targetImg, dx, dy, dw, dh);
      } else {
        // Portrait mobile / tablet / extreme ultrawide:
        // 1. Paint a full-bleed live soft-blurred backdrop so animations glow edge-to-edge on ALL browsers
        //    (downsampling first guarantees silky blur even on iOS Safari where ctx.filter may be unsupported)
        const bgScale = Math.max(vw / framesMeta.sourceWidth, vh / framesMeta.sourceHeight) * 1.1;
        const bw = framesMeta.sourceWidth * bgScale;
        const bh = framesMeta.sourceHeight * bgScale;
        if (!blurCanvasRef.current) {
          blurCanvasRef.current = document.createElement("canvas");
        }
        const tiny = blurCanvasRef.current;
        const tinyH = Math.max(24, Math.round(48 * (vh / vw)));
        if (tiny.width !== 48 || tiny.height !== tinyH) {
          tiny.width = 48;
          tiny.height = tinyH;
        }
        const tctx = tiny.getContext("2d");
        if (tctx) {
          tctx.imageSmoothingEnabled = true;
          tctx.imageSmoothingQuality = "high";
          const tScale = Math.max(tiny.width / framesMeta.sourceWidth, tiny.height / framesMeta.sourceHeight) * 1.12;
          const tw = framesMeta.sourceWidth * tScale;
          const th = framesMeta.sourceHeight * tScale;
          tctx.drawImage(targetImg, (tiny.width - tw) / 2, (tiny.height - th) / 2, tw, th);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(tiny, 0, 0, vw, vh);
          ctx.restore();
        } else {
          ctx.save();
          ctx.filter = "blur(36px) saturate(1.15)";
          ctx.drawImage(targetImg, (vw - bw) / 2, (vh - bh) / 2, bw, bh);
          ctx.restore();
        }

        // Deepen top sky & bottom monument ground smoothly to match the artwork palette
        const envGrad = ctx.createLinearGradient(0, 0, 0, vh);
        envGrad.addColorStop(0, "rgba(18, 52, 108, 0.72)");
        envGrad.addColorStop(0.32, "rgba(22, 68, 134, 0.18)");
        envGrad.addColorStop(0.68, "rgba(24, 58, 112, 0.16)");
        envGrad.addColorStop(1, "rgba(12, 30, 66, 0.88)");
        ctx.fillStyle = envGrad;
        ctx.fillRect(0, 0, vw, vh);

        // 2. Smart mobile zoom: measured headline/subtitle spans x=374..1542 (1168px).
        // Using 1280px safe width on phones makes logo/text/button ~50% larger with clean margins!
        const isPortrait = viewAspect < 1.12;
        const safeWidth = isPortrait
          ? Math.min(1920, Math.max(1280, 1280 + Math.max(0, viewAspect - 0.55) * 900))
          : 1920;
        const scale = isPortrait
          ? Math.min(vw / safeWidth, vh / framesMeta.sourceHeight)
          : Math.min(vw / framesMeta.sourceWidth, vh / framesMeta.sourceHeight);

        dw = framesMeta.sourceWidth * scale;
        dh = framesMeta.sourceHeight * scale;
        dx = (vw - dw) / 2;
        dy = isPortrait ? (vh - dh) * 0.48 : (vh - dh) / 2;

        // 3. Feather the top & bottom edges of the crisp frame into the glowing backdrop
        // using a reusable offscreen canvas so there are never sharp horizontal seam lines
        if (!featherCanvasRef.current) {
          featherCanvasRef.current = document.createElement("canvas");
        }
        const fc = featherCanvasRef.current;
        const fW = Math.max(1, Math.round(Math.min(dw, vw) * dpr));
        const fH = Math.max(1, Math.round(dh * dpr));
        if (fc.width !== fW || fc.height !== fH) {
          fc.width = fW;
          fc.height = fH;
        }
        const fctx = fc.getContext("2d");
        if (fctx && isPortrait) {
          fctx.setTransform(1, 0, 0, 1, 0, 0);
          fctx.clearRect(0, 0, fW, fH);
          fctx.imageSmoothingEnabled = true;
          fctx.imageSmoothingQuality = "high";
          // Draw the visible horizontal slice of the frame
          const visibleLeft = Math.max(0, dx);
          const drawOffsetX = dx - visibleLeft;
          fctx.drawImage(targetImg, drawOffsetX * dpr, 0, dw * dpr, fH);

          // Softly feather top empty sky (0% -> 16%) and bottom edge (93% -> 100%)
          fctx.globalCompositeOperation = "destination-in";
          const mask = fctx.createLinearGradient(0, 0, 0, fH);
          mask.addColorStop(0, "rgba(0,0,0,0)");
          mask.addColorStop(0.16, "rgba(0,0,0,1)");
          mask.addColorStop(0.93, "rgba(0,0,0,1)");
          mask.addColorStop(1, "rgba(0,0,0,0)");
          fctx.fillStyle = mask;
          fctx.fillRect(0, 0, fW, fH);
          fctx.globalCompositeOperation = "source-over";

          ctx.drawImage(fc, visibleLeft, dy, Math.min(dw, vw), dh);

          // Ground the bottom skyline smoothly into dark royal navy
          const groundY = dy + dh * 0.92;
          const groundGrad = ctx.createLinearGradient(0, groundY, 0, vh);
          groundGrad.addColorStop(0, "rgba(16, 39, 82, 0)");
          groundGrad.addColorStop(0.28, "rgba(16, 39, 82, 0.78)");
          groundGrad.addColorStop(1, "rgba(10, 26, 56, 0.96)");
          ctx.fillStyle = groundGrad;
          ctx.fillRect(0, groundY, vw, vh - groundY);
        } else {
          ctx.drawImage(targetImg, dx, dy, dw, dh);
        }
      }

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

  // Cleanup timers, audio, and animation frame on unmount
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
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

    // Play uploaded launch sound synchronously inside the click gesture
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }

    setPhase("playing");
    setSecondsLeft(Math.ceil(LAUNCH_CONFIG.totalLaunchDurationMs / 1000));
    setLaunchProgress(0);
    currentFrameFloatRef.current = 0;

    const prefersReduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      currentFrameFloatRef.current = totalFrames - 1;
      renderFrame(totalFrames - 1, true);
      setLaunchProgress(1);
      setSecondsLeft(0);
      setPhase("complete");
      redirectTimerRef.current = window.setTimeout(navigateToDestination, 400);
      return;
    }

    const totalMs = LAUNCH_CONFIG.totalLaunchDurationMs;
    const animationMs = Math.max(1000, totalMs - LAUNCH_CONFIG.finaleHoldMs);
    playStartTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - playStartTimeRef.current;
      const animProgress = Math.min(1, elapsed / animationMs);
      const totalProgress = Math.min(1, elapsed / totalMs);
      const frameIdx = Math.round(animProgress * (totalFrames - 1));
      const remainingSec = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));

      currentFrameFloatRef.current = frameIdx;
      renderFrame(frameIdx);
      setLaunchProgress(totalProgress);
      setSecondsLeft((prev) => (prev !== remainingSec ? remainingSec : prev));

      if (animProgress >= 1 && lastDrawnFrameRef.current !== totalFrames - 1) {
        currentFrameFloatRef.current = totalFrames - 1;
        renderFrame(totalFrames - 1, true);
      }

      if (totalProgress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentFrameFloatRef.current = totalFrames - 1;
        renderFrame(totalFrames - 1, true);
        setLaunchProgress(1);
        setSecondsLeft(0);
        setPhase("complete");
        rafRef.current = null;
        navigateToDestination();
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
  const buttonMetrics = useMemo(() => {
    const { x, y, width, height } = framesMeta.launchButton;
    const left = drawRect.x + (x / framesMeta.sourceWidth) * drawRect.width;
    const top = drawRect.y + (y / framesMeta.sourceHeight) * drawRect.height;
    const bw = (width / framesMeta.sourceWidth) * drawRect.width;
    const bh = (height / framesMeta.sourceHeight) * drawRect.height;
    return {
      style: {
        left: `${left}px`,
        top: `${top}px`,
        width: `${bw}px`,
        height: `${bh}px`,
        borderRadius: `${bh / 2}px`,
      } as React.CSSProperties,
      fontSize: Math.max(9.5, Math.min(28, bh * 0.31)),
      barHeight: Math.max(3, Math.min(6, bh * 0.075)),
    };
  }, [drawRect]);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden royal-ambient-bg">
      <audio ref={audioRef} src={LAUNCH_CONFIG.launchSoundUrl} preload="auto" />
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
          style={buttonMetrics.style}
          className="group absolute z-20 cursor-pointer transition-transform duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#f5c451]/80 active:scale-[0.97] before:absolute before:-inset-y-2.5 before:-inset-x-1 before:content-['']"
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

      {/* Transform the exact same pill button into a live launching seconds timer while animating */}
      {firstFrameReady && (phase === "playing" || phase === "complete") && (
        <a
          href={LAUNCH_CONFIG.destinationUrl}
          aria-live="polite"
          aria-label={secondsLeft > 0 ? `Launching in ${secondsLeft} seconds` : "Opening Ntravel website"}
          style={buttonMetrics.style}
          className="absolute z-30 flex cursor-pointer items-center justify-center overflow-hidden bg-white shadow-[0_0_30px_rgba(245,196,81,0.55),0_4px_20px_rgba(12,30,66,0.35)] ring-2 ring-[#f5c451]/80 focus:outline-none"
        >
          {/* Subtle animated gold/royal-blue fill tracking launch progress */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-[#f5c451]/25 via-[#ffdf85]/35 to-[#f5c451]/20 transition-[width] duration-100 ease-linear"
            style={{ width: `${launchProgress * 100}%` }}
          />

          {/* Crisp bottom progress bar inside the pill */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 bg-gradient-to-r from-[#14346d] via-[#2d61a6] to-[#f5c451] transition-[width] duration-100 ease-linear"
            style={{
              width: `${launchProgress * 100}%`,
              height: `${buttonMetrics.barHeight}px`,
            }}
          />

          {/* Live countdown typography matching the artwork's crisp navy pill aesthetic */}
          <span
            style={{ fontSize: `${buttonMetrics.fontSize}px` }}
            className="relative z-10 flex items-center gap-[0.35em] whitespace-nowrap font-display font-bold uppercase tracking-[0.06em] text-[#14346d] tabular-nums leading-none"
          >
            {secondsLeft > 0 ? (
              <>
                <span>Launching in</span>
                <span className="inline-flex items-center justify-center rounded-full bg-[#14346d] px-[0.45em] py-[0.16em] text-[#f5c451] shadow-sm">
                  {secondsLeft}s
                </span>
              </>
            ) : (
              <span>Opening Website…</span>
            )}
          </span>
        </a>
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
