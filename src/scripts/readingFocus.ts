/**
 * Visual-center reading focus controller.
 *
 * Highlights the prose paragraph or list item closest to the reader's natural
 * visual center (~42% from the top of the viewport) on mobile or whenever the
 * mouse is not actively hovering a passage inside `#article`.
 */

let cleanup: (() => void) | undefined;

function initReadingFocus() {
  cleanup?.();
  cleanup = undefined;

  const article = document.querySelector<HTMLElement>("#article.app-prose");
  if (!article) return;

  const candidates = Array.from(
    article.querySelectorAll<HTMLElement>(":scope > p, :scope > ul > li, :scope > ol > li")
  ).filter(el => {
    // Skip standalone image paragraphs or empty nodes
    if (
      el.tagName === "P" &&
      el.children.length === 1 &&
      el.children[0].tagName === "IMG" &&
      (el.textContent ?? "").trim() === ""
    ) {
      return false;
    }
    return (el.textContent ?? "").trim().length > 0;
  });

  // Skip spotlight dimming on single-paragraph notes
  if (candidates.length < 2) {
    delete article.dataset.readingFocus;
    return;
  }

  let activeEl: HTMLElement | null = null;
  let rafId = 0;

  const setActive = (next: HTMLElement | null) => {
    if (next === activeEl) return;
    if (activeEl) {
      delete activeEl.dataset.readingActive;
    }
    activeEl = next;
    if (activeEl) {
      activeEl.dataset.readingActive = "true";
      article.dataset.readingFocus = "true";
    } else {
      delete article.dataset.readingFocus;
    }
  };

  const update = () => {
    rafId = 0;
    const vh = window.innerHeight;
    // Natural reading sweet spot sits slightly above geometric viewport center
    const focusY = vh * 0.42;
    const articleRect = article.getBoundingClientRect();

    // Clear focus if reader has scrolled completely past or well above the article
    if (articleRect.bottom < vh * 0.15 || articleRect.top > vh * 0.85) {
      setActive(null);
      return;
    }

    let best: HTMLElement | null = null;
    let bestDist = Infinity;

    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      // Only consider elements actually visible in the viewport
      if (rect.bottom < 0 || rect.top > vh) continue;

      // Distance from focusY to the element's vertical interval (0 if focusY is inside it)
      let dist = 0;
      if (focusY < rect.top) {
        dist = rect.top - focusY;
      } else if (focusY > rect.bottom) {
        dist = focusY - rect.bottom;
      }

      if (dist < bestDist) {
        bestDist = dist;
        best = el;
      }
    }

    // Only keep active if a candidate is reasonably close to the reading zone
    if (best && bestDist <= vh * 0.32) {
      setActive(best);
    } else {
      setActive(null);
    }
  };

  const schedule = () => {
    if (!rafId) {
      rafId = requestAnimationFrame(update);
    }
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  update();

  cleanup = () => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    if (rafId) cancelAnimationFrame(rafId);
    setActive(null);
  };
}

document.addEventListener("astro:page-load", initReadingFocus);
document.addEventListener("astro:before-swap", () => {
  cleanup?.();
  cleanup = undefined;
});
