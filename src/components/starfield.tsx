import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
};

type ShootingStar = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  distance: number;
  duration: number;
  trail: number;
  startedAt: number;
};

export function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !context) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionPreference.matches;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let stars: Star[] = [];
    let shootingStar: ShootingStar | null = null;
    let frameId: number | null = null;
    let nextShotId: number | null = null;
    let starColor = "currentColor";
    let glowColor = "currentColor";
    let disposed = false;

    const readThemeColors = () => {
      const styles = getComputedStyle(document.documentElement);
      starColor = styles.getPropertyValue("--star-color").trim() || "currentColor";
      glowColor = styles.getPropertyValue("--star-glow").trim() || starColor;
      draw(0);
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const count = Math.max(75, Math.min(220, Math.floor((width * height) / 5_500)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.15 + 0.25,
        alpha: Math.random() * 0.38 + 0.14,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.75 + 0.25,
      }));
      draw(0);
    };

    const draw = (now: number) => {
      if (disposed) return;
      context.clearRect(0, 0, width, height);

      for (const star of stars) {
        const shimmer = reducedMotion ? 0.86 : 0.66 + Math.sin(now * 0.001 * star.speed + star.phase) * 0.26;
        context.globalAlpha = Math.max(0.18, Math.min(1, star.alpha * shimmer));
        context.fillStyle = starColor;
        context.beginPath();
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        context.fill();
      }

      if (shootingStar && !reducedMotion) {
        const progress = Math.min(1, (now - shootingStar.startedAt) / shootingStar.duration);
        const tipX = shootingStar.x + shootingStar.dx * shootingStar.distance * progress;
        const tipY = shootingStar.y + shootingStar.dy * shootingStar.distance * progress;
        const tailX = tipX - shootingStar.dx * shootingStar.trail;
        const tailY = tipY - shootingStar.dy * shootingStar.trail;
        const trail = context.createLinearGradient(tailX, tailY, tipX, tipY);
        trail.addColorStop(0, "transparent");
        trail.addColorStop(1, starColor);
        context.globalAlpha = (1 - progress) * 0.92;
        context.strokeStyle = trail;
        context.lineWidth = 1.5;
        context.shadowColor = glowColor;
        context.shadowBlur = 12;
        context.beginPath();
        context.moveTo(tailX, tailY);
        context.lineTo(tipX, tipY);
        context.stroke();
        context.shadowBlur = 0;
        if (progress >= 1) shootingStar = null;
      }

      context.globalAlpha = 1;
    };

    const animate = (now: number) => {
      if (disposed || document.visibilityState !== "visible" || reducedMotion) {
        frameId = null;
        draw(now);
        return;
      }
      draw(now);
      frameId = window.requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (disposed || document.visibilityState !== "visible") return;
      if (reducedMotion) {
        if (frameId !== null) window.cancelAnimationFrame(frameId);
        frameId = null;
        draw(0);
        return;
      }
      if (frameId === null) frameId = window.requestAnimationFrame(animate);
      if (nextShotId === null) {
        nextShotId = window.setTimeout(() => {
          nextShotId = null;
          if (document.visibilityState !== "visible" || reducedMotion) return;
          const angle = (Math.random() * 28 + 24) * (Math.PI / 180);
          const direction = Math.random() > 0.5 ? 1 : -1;
          const duration = Math.random() * 450 + 650;
          const speed = Math.random() * 260 + 420;
          shootingStar = {
            x: direction > 0 ? Math.random() * width * 0.68 : width * (0.32 + Math.random() * 0.68),
            y: Math.random() * height * 0.42,
            dx: Math.cos(angle) * direction,
            dy: Math.sin(angle),
            distance: (speed * duration) / 1_000,
            duration,
            trail: Math.random() * 85 + 105,
            startedAt: performance.now(),
          };
          startAnimation();
        }, 3_000 + Math.random() * 600);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (frameId !== null) window.cancelAnimationFrame(frameId);
        frameId = null;
        if (nextShotId !== null) window.clearTimeout(nextShotId);
        nextShotId = null;
        shootingStar = null;
        draw(0);
        return;
      }
      startAnimation();
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) shootingStar = null;
      startAnimation();
    };

    const themeObserver = new MutationObserver(readThemeColors);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    motionPreference.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", resize, { passive: true });
    resize();
    readThemeColors();
    startAnimation();

    return () => {
      disposed = true;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      if (nextShotId !== null) window.clearTimeout(nextShotId);
      themeObserver.disconnect();
      motionPreference.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield-canvas" aria-hidden="true" />;
}