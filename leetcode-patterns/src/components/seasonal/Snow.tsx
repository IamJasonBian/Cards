import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  alpha: number;
  speed: number; // px per second
  sway: number; // horizontal drift amplitude, px per second
  phase: number;
}

// Deliberately sparse: about one flake per 180x180 px, capped.
const AREA_PER_FLAKE = 32_000;
const MAX_FLAKES = 70;
const FRAME_MS = 1000 / 30; // slow flakes do not need 60fps

function makeFlake(width: number, height: number, atTop = false): Flake {
  const depth = Math.random(); // far flakes are smaller, fainter and slower
  return {
    x: Math.random() * width,
    y: atTop ? -4 : Math.random() * height,
    r: 0.7 + depth * 1.3,
    alpha: 0.22 + depth * 0.33,
    speed: 10 + depth * 18,
    sway: 4 + Math.random() * 8,
    phase: Math.random() * Math.PI * 2,
  };
}

/** Light snowfall on one fixed canvas. Purely decorative; ignores all input. */
export function Snow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;

    function draw() {
      ctx!.clearRect(0, 0, width, height);
      ctx!.fillStyle = "#fff";
      for (const f of flakes) {
        ctx!.globalAlpha = f.alpha;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
      }
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const elapsed = now - last;
      if (elapsed < FRAME_MS) return;
      last = now;
      const dt = Math.min(elapsed, 100) / 1000; // clamp so a stall is not a jump
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.x += Math.sin(now / 1800 + f.phase) * f.sway * dt;
        if (f.y > height + 4) flakes[i] = makeFlake(width, height, true);
        else if (f.x < -4) f.x = width + 4;
        else if (f.x > width + 4) f.x = -4;
      }
      draw();
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    // Animate only while the tab is visible and motion is welcome; with
    // reduced motion the flakes are drawn once and stay still.
    function sync() {
      stop();
      if (document.hidden) return;
      if (reducedMotion.matches) {
        draw();
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE));
      flakes = Array.from({ length: count }, () => makeFlake(width, height));
      draw();
    }

    resize();
    sync();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", sync);
    reducedMotion.addEventListener("change", sync);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
      reducedMotion.removeEventListener("change", sync);
    };
  }, []);

  // z-[5]: over page content, under the sticky nav (z-10), menus and modals.
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-seasonal-effect="snow"
      className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
    />
  );
}
