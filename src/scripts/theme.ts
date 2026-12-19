const THEME_KEY = "theme";
const LIGHT = "light";
const DARK = "dark";

function getPreferredTheme(): string {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored) return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? DARK
    : LIGHT;
}

// Reuse the value already set by the inline FOUC-prevention script if available.
let themeValue: string =
  (window as unknown as { __theme?: { value: string } }).__theme?.value ??
  getPreferredTheme();

function persist(): void {
  localStorage.setItem(THEME_KEY, themeValue);
  reflect();
}

function reflect(): void {
  const root = document.firstElementChild;
  root?.setAttribute("data-theme", themeValue);
  root?.classList.toggle("dark", themeValue === DARK);
  document.querySelector("#theme-btn")?.setAttribute("aria-label", themeValue);

  // Fill <meta name="theme-color"> with the computed background colour so
  // Android's browser chrome matches the page background.
  const bg = window.getComputedStyle(document.body).backgroundColor;
  document
    .querySelector("meta[name='theme-color']")
    ?.setAttribute("content", bg);
}

let activeTransitionId = 0;

function toggleThemeWithRipple(btn: HTMLElement): void {
  const nextTheme = themeValue === LIGHT ? DARK : LIGHT;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const startViewTransition = (
    document as Document & {
      startViewTransition?: (cb: () => void) => {
        finished: Promise<void>;
      };
    }
  ).startViewTransition;

  if (!startViewTransition || prefersReducedMotion) {
    themeValue = nextTheme;
    persist();
    return;
  }

  const rect = btn.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const isExpanding = nextTheme === DARK;
  const root = document.documentElement;
  const transitionId = ++activeTransitionId;

  root.style.setProperty("--theme-ripple-x", `${x}px`);
  root.style.setProperty("--theme-ripple-y", `${y}px`);
  root.style.setProperty("--theme-ripple-r", `${endRadius}px`);
  root.dataset.themeTransition = isExpanding ? "expand" : "shrink";

  const transition = startViewTransition.call(document, () => {
    themeValue = nextTheme;
    persist();
  });

  transition.finished.finally(() => {
    if (transitionId !== activeTransitionId) return;
    delete root.dataset.themeTransition;
    root.style.removeProperty("--theme-ripple-x");
    root.style.removeProperty("--theme-ripple-y");
    root.style.removeProperty("--theme-ripple-r");
  });
}

function setup(): void {
  reflect();
  const btn = document.querySelector<HTMLElement>("#theme-btn");
  if (!btn || btn.dataset.themeBound === "true") return;
  btn.dataset.themeBound = "true";
  btn.addEventListener("click", () => toggleThemeWithRipple(btn));
}

setup();

// Re-run after View Transitions navigation.
document.addEventListener("astro:after-swap", setup);

// Carry the theme-color value across View Transitions to prevent the
// Android navigation bar from flashing during page transitions.
document.addEventListener("astro:before-swap", event => {
  const color = document
    .querySelector("meta[name='theme-color']")
    ?.getAttribute("content");
  if (color) {
    (event as { newDocument: Document }).newDocument
      .querySelector("meta[name='theme-color']")
      ?.setAttribute("content", color);
  }
});

// Sync with OS-level dark/light preference changes.
window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", ({ matches }) => {
    themeValue = matches ? DARK : LIGHT;
    persist();
  });
