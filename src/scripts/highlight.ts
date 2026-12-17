/**
 * Scroll-triggered hand-drawn note highlight controller.
 *
 * Watches every `.note-highlight` / `mark` inside `#article` (or `.app-prose`)
 * and reveals the marker stroke from left to right once the reader scrolls
 * the passage into the reading viewport.
 */

let highlightObserver: IntersectionObserver | null = null;

function revealHighlight(el: HTMLElement, delayMs = 0) {
  if (el.dataset.highlighted === "true") return;
  const baseDelay = Number(el.dataset.highlightDelay ?? 0);
  const totalDelay = baseDelay + delayMs;
  if (totalDelay > 0) {
    el.style.setProperty("--highlight-delay", `${totalDelay}ms`);
  }
  el.dataset.highlighted = "true";
}

function initNoteHighlights() {
  highlightObserver?.disconnect();
  highlightObserver = null;

  const targets = Array.from(
    document.querySelectorAll<HTMLElement>(
      ".app-prose mark, mark.note-highlight"
    )
  );
  if (targets.length === 0) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  for (const el of targets) {
    el.classList.add("note-highlight");

    // Scale stroke duration naturally with text length so pen speed feels consistent
    const textLen = (el.textContent ?? "").trim().length;
    const durationSec = Math.min(1.25, Math.max(0.55, 0.42 + textLen * 0.022));
    el.style.setProperty("--highlight-duration", `${durationSec.toFixed(2)}s`);

    if (prefersReducedMotion) {
      revealHighlight(el);
      continue;
    }

    // If user jumped mid-page via anchor link, immediately reveal already-passed marks
    const rect = el.getBoundingClientRect();
    if (rect.bottom < 0) {
      revealHighlight(el);
    }
  }

  if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
    targets.forEach(el => revealHighlight(el));
    return;
  }

  highlightObserver = new IntersectionObserver(
    entries => {
      let staggerIndex = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        revealHighlight(el, staggerIndex * 200);
        staggerIndex++;
        highlightObserver?.unobserve(el);
      }
    },
    {
      // Trigger once the passage enters the reader's active reading area
      rootMargin: "0px 0px -15% 0px",
      threshold: 0.2,
    }
  );

  for (const el of targets) {
    if (el.dataset.highlighted !== "true") {
      highlightObserver.observe(el);
    }
  }
}

document.addEventListener("astro:page-load", initNoteHighlights);
document.addEventListener("astro:before-swap", () => {
  highlightObserver?.disconnect();
  highlightObserver = null;
});
