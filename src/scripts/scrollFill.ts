interface FillWord {
  el: HTMLElement;
  start: number;
  end: number;
  lastPos: number;
}

interface FillTarget {
  container: HTMLElement;
  words: FillWord[];
}

const OVERLAP = 0.04;

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function buildTarget(container: HTMLElement): FillTarget | null {
  const wordEls = Array.from(container.querySelectorAll<HTMLElement>("[data-fill-word]"));
  if (wordEls.length === 0) return null;

  const weights = wordEls.map((el) => Math.max(2, el.textContent?.trim().length ?? 1));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const span = 1 - OVERLAP;

  let cumulative = 0;
  const words: FillWord[] = wordEls.map((el, index) => {
    const weight = weights[index];
    const start = (cumulative / totalWeight) * span;
    cumulative += weight;
    const end = (cumulative / totalWeight) * span + OVERLAP;
    return { el, start, end, lastPos: -1 };
  });

  return { container, words };
}

function computeProgress(rect: DOMRect, vh: number, atBottom: boolean) {
  if (atBottom && rect.top < vh && rect.bottom > 0) return 1;
  const startY = vh * 0.88;
  const endY = vh * 0.36;
  const anchor = rect.top + rect.height * 0.5;
  return clamp01((startY - anchor) / (startY - endY));
}

function applyProgress(target: FillTarget, progress: number) {
  for (const word of target.words) {
    const wordP = clamp01((progress - word.start) / (word.end - word.start));
    const pos = (1 - wordP) * 100;
    if (Math.abs(pos - word.lastPos) > 0.05) {
      word.lastPos = pos;
      word.el.style.backgroundPosition = `${pos.toFixed(2)}% 0`;
    }
  }
}

function initScrollFill() {
  const containers = Array.from(document.querySelectorAll<HTMLElement>("[data-scroll-fill]"));
  if (containers.length === 0) return;

  const targets: FillTarget[] = [];
  for (const container of containers) {
    const target = buildTarget(container);
    if (target) targets.push(target);
  }

  if (targets.length === 0) return;

  let rafId = 0;

  const update = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const atBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 2;
    const measurements = targets.map((target) => ({
      target,
      progress: computeProgress(target.container.getBoundingClientRect(), vh, atBottom),
    }));

    for (const { target, progress } of measurements) {
      applyProgress(target, progress);
    }
  };

  const scheduleUpdate = () => {
    if (rafId) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      update();
    });
  };

  update();

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  window.addEventListener("load", update);
  window.addEventListener("pageshow", update);
}

initScrollFill();
