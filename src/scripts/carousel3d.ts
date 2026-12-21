export type CarouselVariant = "spherical" | "coverflow" | "concave";
export type CarouselMotion = "glide" | "step";

export interface SphericalCarouselConfig {
  variant: CarouselVariant;
  motion: CarouselMotion;
  speed: number;
  perspective: number;
  radiusX: number;
  radiusZ: number;
  arcDrop: number;
  stepDeg: number;
  blurDepth: number;
}

const STEP_HOLD_MS = 3600;
const INTERACTION_PAUSE_MS = 3800;
const SPRING_STIFFNESS = 36;
const SPRING_DAMPING = 11;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseVariant(value: string | undefined): CarouselVariant {
  if (value === "coverflow" || value === "concave" || value === "spherical") return value;
  return "spherical";
}

function parseMotion(value: string | undefined): CarouselMotion {
  return value === "step" ? "step" : "glide";
}

function wrappedDelta(index: number, pos: number, total: number): number {
  let d = (((index - pos) % total) + total) % total;
  if (d > total / 2) d -= total;
  return d;
}

function formatTwo(n: number): string {
  return String(n).padStart(2, "0");
}

function initSphericalCarousel(root: HTMLElement) {
  if (root.dataset.carouselInit === "true") return;
  root.dataset.carouselInit = "true";

  const stage = root.querySelector<HTMLElement>("[data-carousel-stage]");
  const camera = root.querySelector<HTMLElement>("[data-carousel-camera]");
  const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-carousel-card]"));
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-carousel-dot]"));
  const counterEl = root.querySelector<HTMLElement>("[data-carousel-counter]");
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-carousel-prev]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-carousel-next]");
  const toggleBtn = root.querySelector<HTMLButtonElement>("[data-carousel-toggle]");
  const iconPause = toggleBtn?.querySelector<SVGElement>("[data-icon-pause]");
  const iconPlay = toggleBtn?.querySelector<SVGElement>("[data-icon-play]");

  if (!stage || !camera || cards.length === 0) return;

  const M = cards.length;
  const N = Math.max(1, parseNumber(root.dataset.uniqueCount, M));

  const cfg: SphericalCarouselConfig = {
    variant: parseVariant(root.dataset.variant),
    motion: parseMotion(root.dataset.motion),
    speed: parseNumber(root.dataset.speed, 0.14),
    perspective: parseNumber(root.dataset.perspective, 1650),
    radiusX: parseNumber(root.dataset.radiusX, 880),
    radiusZ: parseNumber(root.dataset.radiusZ, 1150),
    arcDrop: parseNumber(root.dataset.arcDrop, 0),
    stepDeg: parseNumber(root.dataset.stepDeg, 24),
    blurDepth: parseNumber(root.dataset.blurDepth, 0.3),
  };

  stage.style.setProperty("--carousel-perspective", `${cfg.perspective}px`);

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;

  let stageWidth = stage.clientWidth || window.innerWidth || 1200;
  let pos = 0;
  let velocity = 0;
  let springTarget: number | null = null;
  let isPlaying = !reducedMotion;
  let isFocusWithin = false;
  let isInView = true;
  let isVisibleTab = document.visibilityState !== "hidden";
  let resumeAt = 0;
  let nextStepAt = performance.now() + STEP_HOLD_MS;
  let activeUniqueIdx = -1;

  // Touch drag state (desktop mouse never interacts with the 3D stage)
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastTime = 0;
  let dragLocked = false;

  // Animation loop state
  let rafId = 0;
  let lastFrameTime = 0;

  const updateToggleUI = () => {
    if (!toggleBtn) return;
    toggleBtn.setAttribute("aria-pressed", String(!isPlaying));
    toggleBtn.setAttribute("aria-label", isPlaying ? "Pause carousel" : "Play carousel");
    if (iconPause) iconPause.toggleAttribute("hidden", !isPlaying);
    if (iconPlay) iconPlay.toggleAttribute("hidden", isPlaying);
  };

  const updateActiveIndicators = (idx: number) => {
    if (idx === activeUniqueIdx) return;
    activeUniqueIdx = idx;

    for (let i = 0; i < dots.length; i++) {
      const isCurrent = i === idx;
      dots[i].classList.toggle("is-active", isCurrent);
      if (isCurrent) {
        dots[i].setAttribute("aria-current", "true");
      } else {
        dots[i].removeAttribute("aria-current");
      }
    }

    if (counterEl) {
      counterEl.textContent = `${formatTwo(idx + 1)} / ${formatTwo(N)}`;
    }
  };

  const render = () => {
    const widthScale = clamp(stageWidth / 1160, 0.44, 1.08);
    const depthScale = clamp(stageWidth / 1080, 0.48, 1.05);
    const effStepDeg = cfg.stepDeg;
    const measuredCardWidth = cards[0].offsetWidth;
    const cardWidth =
      measuredCardWidth > 0
        ? measuredCardWidth
        : clamp(stageWidth * 0.76, 272, 336);
    const sinStep = Math.max(0.15, Math.sin((effStepDeg * Math.PI) / 180));
    const minGap = stageWidth < 640 ? 18 : 24;
    const minRx = ((cardWidth + minGap) * 1.04) / sinStep;

    const closestVisualIdx = ((Math.round(pos) % M) + M) % M;
    const closestUniqueIdx = closestVisualIdx % N;
    updateActiveIndicators(closestUniqueIdx);

    for (let i = 0; i < M; i++) {
      const card = cards[i];
      const d = wrappedDelta(i, pos, M);

      let x = 0;
      let y = 0;
      let z = 0;
      let rotY = 0;
      let rotX = 0;
      let depthNorm = 0;
      let visible = true;
      let opacity = 1;
      let blur = 0;
      let zIndex = 1000;

      if (cfg.variant === "spherical") {
        const thetaDeg = d * effStepDeg;
        const theta = (thetaDeg * Math.PI) / 180;
        const rx = Math.max(cfg.radiusX * widthScale, minRx);
        const rz = cfg.radiusZ * depthScale;
        const ryDrop = cfg.arcDrop * depthScale;

        x = rx * Math.sin(theta);
        z = rz * (Math.cos(theta) - 1);
        y = ryDrop * (1 - Math.cos(theta));
        rotX = cfg.arcDrop > 0 ? -Math.min(6, (1 - Math.cos(theta)) * 8) : 0;

        const absDeg = Math.abs(thetaDeg);
        const limbDeg =
          (Math.acos(clamp(rz / (cfg.perspective + rz), 0, 0.95)) * 180) / Math.PI;
        const fadeEnd = Math.min(74, Math.max(54, limbDeg + 1));
        const u = clamp01(absDeg / fadeEnd);

        rotY = Math.sign(thetaDeg) * Math.pow(u, 1.35) * 54;
        visible = absDeg < fadeEnd;
        depthNorm = u;
        opacity = !visible
          ? 0
          : Math.pow(Math.max(0, Math.cos(u * (Math.PI / 2))), 0.85);
        blur =
          !reducedMotion && depthNorm > 0.4
            ? Math.pow((depthNorm - 0.4) / 0.6, 1.45) * cfg.blurDepth
            : 0;
        zIndex = Math.round(1000 - absDeg * 10);
      } else if (cfg.variant === "coverflow") {
        const cardStep = clamp(stageWidth * 0.21, 140, 230);
        const absD = Math.abs(d);

        x = d * cardStep * (1 - Math.min(0.22, absD * 0.05));
        z = -absD * 145 * depthScale - d * d * 22 * depthScale;
        y = 0;
        rotY = clamp(-d * 38, -62, 62);
        rotX = 0;

        visible = absD < 3.4;
        depthNorm = clamp01(absD / 2.8);
        opacity = !visible ? 0 : Math.max(0, 1 - Math.pow(absD / 3.4, 1.8));
        blur =
          !reducedMotion && depthNorm > 0.22
            ? Math.pow((depthNorm - 0.22) / 0.78, 1.4) * cfg.blurDepth
            : 0;
        zIndex = Math.round(1000 - absD * 100);
      } else {
        // Concave inner panorama
        const thetaDeg = d * effStepDeg;
        const theta = (thetaDeg * Math.PI) / 180;

        x = Math.max(cfg.radiusX * 0.88 * widthScale, minRx) * Math.sin(theta);
        z =
          -180 * depthScale +
          Math.min(200, cfg.radiusZ * 0.34 * depthScale * (1 - Math.cos(theta)));
        y = -cfg.arcDrop * 0.35 * depthScale * (1 - Math.cos(theta));
        rotY = -thetaDeg * 0.88;
        rotX = Math.min(5, (1 - Math.cos(theta)) * 7);

        const absDeg = Math.abs(thetaDeg);
        visible = absDeg < 82;
        depthNorm = clamp01(absDeg / 76);
        opacity = !visible
          ? 0
          : Math.pow(Math.max(0, Math.cos((absDeg / 82) * (Math.PI / 2))), 0.75);
        blur =
          !reducedMotion && depthNorm > 0.3
            ? Math.pow((depthNorm - 0.3) / 0.7, 1.4) * cfg.blurDepth * 0.7
            : 0;
        zIndex = Math.round(1000 - absDeg * 10);
      }

      const isActive = i === closestVisualIdx && Math.abs(d) < 0.5;
      card.dataset.active = isActive ? "true" : "false";
      card.style.setProperty("--depth", depthNorm.toFixed(3));
      card.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px), ${z.toFixed(2)}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
      card.style.opacity = opacity.toFixed(3);
      card.style.filter = blur > 0.04 ? `blur(${blur.toFixed(2)}px)` : "none";
      card.style.zIndex = String(zIndex);
      card.style.visibility = visible ? "visible" : "hidden";
      card.style.pointerEvents = "none";
    }

    camera.style.transform = "none";
  };

  const canAutoAdvance = () =>
    isPlaying &&
    !reducedMotion &&
    !dragLocked &&
    pointerId === null &&
    !isFocusWithin;

  const ensureLoop = () => {
    if (rafId || !isInView || !isVisibleTab) return;
    lastFrameTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  };

  const springTo = (target: number, pauseAuto: boolean) => {
    springTarget = target;
    if (pauseAuto) {
      const now = performance.now();
      resumeAt = now + INTERACTION_PAUSE_MS;
      nextStepAt = resumeAt;
    }
    ensureLoop();
  };

  const springToUnique = (targetUniqueIdx: number) => {
    const currentMod = ((pos % N) + N) % N;
    let delta = targetUniqueIdx - currentMod;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    springTo(Math.round(pos + delta), true);
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!isInView || !isVisibleTab) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    let activeMotion = false;

    // Spring animation takes precedence
    if (springTarget !== null) {
      const err = springTarget - pos;
      const accel = SPRING_STIFFNESS * err - SPRING_DAMPING * velocity;
      velocity += accel * dt;
      pos += velocity * dt;

      if (Math.abs(err) < 0.002 && Math.abs(velocity) < 0.01) {
        pos = springTarget;
        velocity = 0;
        springTarget = null;
        if (cfg.motion === "step") {
          nextStepAt = Math.max(nextStepAt, now + STEP_HOLD_MS);
        }
      } else {
        activeMotion = true;
      }
    } else if (!dragLocked && Math.abs(velocity) > 0.008) {
      // Coasting inertia after pointer drag
      pos += velocity * dt;
      velocity *= Math.exp(-4.5 * dt);
      activeMotion = true;
    } else if (!dragLocked) {
      velocity = 0;
      if (canAutoAdvance()) {
        if (cfg.motion === "glide") {
          if (now >= resumeAt) {
            pos += cfg.speed * dt;
          }
          activeMotion = true;
        } else {
          // Step-and-pause mode
          if (now >= nextStepAt && now >= resumeAt) {
            springTarget = Math.round(pos) + 1;
            nextStepAt = now + STEP_HOLD_MS;
          }
          activeMotion = true;
        }
      }
    }

    // Keep pos bounded numerically without shifting visuals
    if (Math.abs(pos) > M * 1000 && springTarget === null) {
      pos = ((pos % M) + M) % M;
    }

    render();

    if (activeMotion || pointerId !== null) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  // Touch-only swipe handlers (no mouse hover, tilt, drag, or click interference)
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") return;
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastTime = performance.now();
    dragLocked = false;
    springTarget = null;
    velocity = 0;
  });

  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "touch") return;
    if (pointerId !== event.pointerId) return;

    const dxFromStart = event.clientX - startX;
    const dyFromStart = event.clientY - startY;

    if (!dragLocked) {
      if (Math.abs(dxFromStart) > 6 && Math.abs(dxFromStart) > Math.abs(dyFromStart)) {
        dragLocked = true;
        try {
          stage.setPointerCapture(event.pointerId);
        } catch {
          // Ignore if capture is unavailable
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    const dt = Math.max(0.008, (now - lastTime) / 1000);
    const deltaX = event.clientX - lastX;
    const sensitivity = clamp(stageWidth * 0.28, 180, 320);
    const deltaPos = -deltaX / sensitivity;

    pos += deltaPos;
    velocity = clamp(deltaPos / dt, -5.5, 5.5);
    lastX = event.clientX;
    lastTime = now;
    render();
    ensureLoop();
  });

  const endPointer = (event: PointerEvent) => {
    if (pointerId !== event.pointerId) return;
    const wasDragging = dragLocked;
    pointerId = null;
    dragLocked = false;

    try {
      if (stage.hasPointerCapture(event.pointerId)) {
        stage.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (wasDragging) {
      const now = performance.now();
      resumeAt = now + INTERACTION_PAUSE_MS;
      nextStepAt = resumeAt;
      if (cfg.motion === "step") {
        springTo(Math.round(pos + velocity * 0.28), true);
      } else {
        ensureLoop();
      }
    } else {
      ensureLoop();
    }
  };

  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);

  // Control bar buttons
  prevBtn?.addEventListener("click", () => {
    springTo(Math.round(pos) - 1, true);
  });

  nextBtn?.addEventListener("click", () => {
    springTo(Math.round(pos) + 1, true);
  });

  dots.forEach((dot, idx) => {
    dot.addEventListener("click", () => {
      springToUnique(idx);
    });
  });

  toggleBtn?.addEventListener("click", () => {
    isPlaying = !isPlaying;
    if (isPlaying) {
      resumeAt = 0;
      nextStepAt = performance.now() + STEP_HOLD_MS;
    }
    updateToggleUI();
    ensureLoop();
  });

  // Keyboard support when carousel has focus
  root.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      springTo(Math.round(pos) - 1, true);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      springTo(Math.round(pos) + 1, true);
    }
  });

  root.addEventListener("focusin", () => {
    isFocusWithin = true;
  });

  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) {
      isFocusWithin = false;
      ensureLoop();
    }
  });

  // Dynamic live configuration event (used by Carousel Lab tuner)
  root.addEventListener("carousel3d:config", (event) => {
    const detail = (event as CustomEvent<Partial<SphericalCarouselConfig>>).detail;
    if (!detail) return;
    if (detail.variant !== undefined) cfg.variant = detail.variant;
    if (detail.motion !== undefined) {
      cfg.motion = detail.motion;
      if (cfg.motion === "step") {
        springTarget = Math.round(pos);
        nextStepAt = performance.now() + STEP_HOLD_MS;
      } else {
        springTarget = null;
        resumeAt = 0;
      }
    }
    if (detail.speed !== undefined) cfg.speed = detail.speed;
    if (detail.perspective !== undefined) {
      cfg.perspective = detail.perspective;
      stage.style.setProperty("--carousel-perspective", `${cfg.perspective}px`);
    }
    if (detail.radiusX !== undefined) cfg.radiusX = detail.radiusX;
    if (detail.radiusZ !== undefined) cfg.radiusZ = detail.radiusZ;
    if (detail.arcDrop !== undefined) cfg.arcDrop = detail.arcDrop;
    if (detail.stepDeg !== undefined) cfg.stepDeg = detail.stepDeg;
    if (detail.blurDepth !== undefined) cfg.blurDepth = detail.blurDepth;

    render();
    ensureLoop();
  });

  // Refresh event (used when switching from a hidden tab/panel)
  root.addEventListener("carousel3d:refresh", () => {
    const measured = stage.clientWidth;
    if (measured > 0) stageWidth = measured;
    render();
    ensureLoop();
  });

  // ResizeObserver keeps spherical scaling responsive
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width ?? stage.clientWidth;
      if (nextWidth > 0 && Math.abs(nextWidth - stageWidth) > 0.5) {
        stageWidth = nextWidth;
        render();
      }
    });
    ro.observe(stage);
  } else {
    window.addEventListener(
      "resize",
      () => {
        const nextWidth = stage.clientWidth;
        if (nextWidth > 0) {
          stageWidth = nextWidth;
          render();
        }
      },
      { passive: true },
    );
  }

  // Pause animation when scrolled off-screen
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isInView = entries[0]?.isIntersecting ?? true;
        if (isInView) ensureLoop();
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(root);
  }

  document.addEventListener("visibilitychange", () => {
    isVisibleTab = document.visibilityState !== "hidden";
    if (isVisibleTab) ensureLoop();
  });

  reducedMotionQuery.addEventListener("change", (event) => {
    reducedMotion = event.matches;
    if (reducedMotion) {
      isPlaying = false;
    }
    updateToggleUI();
    render();
    ensureLoop();
  });

  // Initial synchronous layout + start loop
  updateToggleUI();
  render();
  ensureLoop();
}

export function initSphericalCarousels() {
  document
    .querySelectorAll<HTMLElement>("[data-spherical-carousel]")
    .forEach(initSphericalCarousel);
}

initSphericalCarousels();
