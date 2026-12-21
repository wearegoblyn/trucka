function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function initMovingCarousel(root: HTMLElement) {
  if (root.dataset.trackInit === "true") return;
  root.dataset.trackInit = "true";

  const viewport = root.querySelector<HTMLElement>("[data-track-viewport]");
  const track = root.querySelector<HTMLElement>("[data-track-rail]");
  const primaryGroup = root.querySelector<HTMLElement>('[data-track-group="primary"]');
  const cloneGroup = root.querySelector<HTMLElement>("[data-track-clone]");
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-track-prev]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-track-next]");
  const toggleBtn = root.querySelector<HTMLButtonElement>("[data-track-toggle]");
  const iconPause = toggleBtn?.querySelector<SVGElement>("[data-icon-pause]");
  const iconPlay = toggleBtn?.querySelector<SVGElement>("[data-icon-play]");

  if (!viewport || !track || !primaryGroup) return;

  const baseSpeed = Math.max(8, Number(root.dataset.speed) || 38);
  const direction = root.dataset.direction === "right" ? -1 : 1;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;

  let singleSetWidth = 0;
  let cardStep = 340;
  let offset = 0;
  let currentSpeed = 0;
  let inertiaVelocity = 0;
  let springOffsetTarget: number | null = null;

  let isPlaying = !reducedMotion;
  let isHovered = false;
  let isFocusWithin = false;
  let isInView = true;
  let isVisibleTab = document.visibilityState !== "hidden";
  let resumeAt = 0;

  // Pointer drag state
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastTime = 0;
  let dragLocked = false;

  let rafId = 0;
  let lastFrameTime = 0;

  const measure = () => {
    const style = window.getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap) || 20;
    if (cloneGroup && cloneGroup.offsetLeft > primaryGroup.offsetLeft) {
      singleSetWidth = cloneGroup.offsetLeft - primaryGroup.offsetLeft;
    } else {
      singleSetWidth = primaryGroup.getBoundingClientRect().width + gap;
    }

    const firstCard = primaryGroup.querySelector<HTMLElement>(".moving-card");
    if (firstCard) {
      cardStep = firstCard.getBoundingClientRect().width + gap;
    }
  };

  const wrapOffset = () => {
    if (singleSetWidth <= 0) return;
    while (offset >= singleSetWidth) {
      offset -= singleSetWidth;
      if (springOffsetTarget !== null) springOffsetTarget -= singleSetWidth;
    }
    while (offset < 0) {
      offset += singleSetWidth;
      if (springOffsetTarget !== null) springOffsetTarget += singleSetWidth;
    }
  };

  const render = () => {
    if (reducedMotion) {
      track.style.transform = "";
      return;
    }
    wrapOffset();
    track.style.transform = `translate3d(${(-offset).toFixed(2)}px, 0, 0)`;
  };

  const updateToggleUI = () => {
    if (!toggleBtn) return;
    toggleBtn.setAttribute("aria-pressed", String(!isPlaying));
    toggleBtn.setAttribute("aria-label", isPlaying ? "Pause carousel" : "Play carousel");
    if (iconPause) iconPause.toggleAttribute("hidden", !isPlaying);
    if (iconPlay) iconPlay.toggleAttribute("hidden", isPlaying);
  };

  const ensureLoop = () => {
    if (rafId || reducedMotion || !isInView || !isVisibleTab) return;
    lastFrameTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  };

  const stepBy = (dir: number) => {
    if (reducedMotion) return;
    measure();
    inertiaVelocity = 0;
    const base = springOffsetTarget !== null ? springOffsetTarget : offset;
    springOffsetTarget = base + dir * cardStep;
    resumeAt = performance.now() + 2600;
    ensureLoop();
  };

  const tick = (now: number) => {
    rafId = 0;
    if (reducedMotion || !isInView || !isVisibleTab) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    let keepRunning = false;

    if (springOffsetTarget !== null && !dragLocked) {
      const err = springOffsetTarget - offset;
      offset += err * Math.min(1, dt * 8.5);
      currentSpeed = 0;
      if (Math.abs(err) < 0.75) {
        offset = springOffsetTarget;
        springOffsetTarget = null;
      } else {
        keepRunning = true;
      }
    } else if (!dragLocked && Math.abs(inertiaVelocity) > 4) {
      offset += inertiaVelocity * dt;
      inertiaVelocity *= Math.exp(-4.2 * dt);
      keepRunning = true;
    } else if (!dragLocked) {
      inertiaVelocity = 0;
      const shouldMove =
        isPlaying && !isHovered && !isFocusWithin && now >= resumeAt;
      const targetSpeed = shouldMove ? baseSpeed * direction : 0;
      currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 6);
      if (Math.abs(currentSpeed) > 0.15) {
        offset += currentSpeed * dt;
        keepRunning = true;
      } else {
        currentSpeed = 0;
        if (shouldMove) keepRunning = true;
      }
      if (isPlaying && !isHovered && !isFocusWithin && now < resumeAt) {
        keepRunning = true;
      }
    }

    render();

    if (keepRunning || pointerId !== null) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  // Drag to scrub
  viewport.addEventListener("pointerdown", (event) => {
    if (reducedMotion) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastTime = performance.now();
    dragLocked = false;
    springOffsetTarget = null;
    inertiaVelocity = 0;
    currentSpeed = 0;
  });

  viewport.addEventListener("pointermove", (event) => {
    if (pointerId !== event.pointerId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (!dragLocked) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        dragLocked = true;
        viewport.classList.add("is-dragging");
        try {
          viewport.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    const dt = Math.max(0.008, (now - lastTime) / 1000);
    const deltaX = event.clientX - lastX;
    offset -= deltaX;
    inertiaVelocity = clamp(-deltaX / dt, -900, 900);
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
    viewport.classList.remove("is-dragging");

    try {
      if (viewport.hasPointerCapture(event.pointerId)) {
        viewport.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (wasDragging) {
      resumeAt = performance.now() + 2400;
      ensureLoop();
    }
  };

  viewport.addEventListener("pointerup", endPointer);
  viewport.addEventListener("pointercancel", endPointer);

  viewport.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") {
      isHovered = true;
      ensureLoop();
    }
  });

  viewport.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") {
      isHovered = false;
      ensureLoop();
    }
  });

  prevBtn?.addEventListener("click", () => stepBy(-1));
  nextBtn?.addEventListener("click", () => stepBy(1));

  toggleBtn?.addEventListener("click", () => {
    isPlaying = !isPlaying;
    if (isPlaying) resumeAt = 0;
    updateToggleUI();
    ensureLoop();
  });

  root.addEventListener("focusin", () => {
    isFocusWithin = true;
    ensureLoop();
  });

  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) {
      isFocusWithin = false;
      ensureLoop();
    }
  });

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => {
      measure();
      render();
    });
    ro.observe(primaryGroup);
  } else {
    window.addEventListener(
      "resize",
      () => {
        measure();
        render();
      },
      { passive: true },
    );
  }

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
      offset = 0;
      currentSpeed = 0;
      inertiaVelocity = 0;
      springOffsetTarget = null;
    }
    updateToggleUI();
    render();
    ensureLoop();
  });

  measure();
  updateToggleUI();
  render();
  ensureLoop();
}

export function initMovingCarousels() {
  document
    .querySelectorAll<HTMLElement>("[data-moving-carousel]")
    .forEach(initMovingCarousel);
}

initMovingCarousels();
