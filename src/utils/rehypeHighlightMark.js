const SKIP_TAGS = new Set([
  "code",
  "pre",
  "script",
  "style",
  "kbd",
  "samp",
  "svg",
  "math",
  "textarea",
]);

const MARK_DELIMITER = /(?<!=)==(?!=)/g;

/**
 * Rehype plugin that converts `==highlighted text==` into
 * `<mark class="note-highlight">...</mark>` and enhances existing `<mark>`
 * elements with the `note-highlight` class so all highlighted text shares the
 * scroll-triggered hand-drawn marker effect.
 *
 * Works across inline siblings (e.g. `==important **bold** note==`) while
 * skipping code blocks, inline code, scripts, and triple equals (`===`).
 */
export const rehypeHighlightMark = () => tree => {
  const addHighlightClass = node => {
    node.properties ??= {};
    const existing = node.properties.className;
    if (Array.isArray(existing)) {
      if (!existing.includes("note-highlight")) {
        existing.push("note-highlight");
      }
    } else if (typeof existing === "string") {
      if (!existing.split(/\s+/).includes("note-highlight")) {
        node.properties.className = `${existing} note-highlight`;
      }
    } else {
      node.properties.className = ["note-highlight"];
    }
  };

  const transform = node => {
    if (!node || !Array.isArray(node.children)) return;
    if (node.type === "element" && SKIP_TAGS.has(node.tagName)) return;

    // First, recurse into children so nested inline elements are processed
    for (const child of node.children) {
      if (child.type === "element" && child.tagName === "mark") {
        addHighlightClass(child);
      }
      transform(child);
    }

    // Check if any direct text child contains `==`
    const hasMarker = node.children.some(
      child => child.type === "text" && /(?<!=)==(?!=)/.test(child.value)
    );
    if (!hasMarker) return;

    // Flatten text nodes around `==` delimiters into a token stream
    const tokens = [];
    for (const child of node.children) {
      if (child.type !== "text") {
        tokens.push({ kind: "node", node: child });
        continue;
      }

      const value = child.value;
      let lastIndex = 0;
      let match;
      MARK_DELIMITER.lastIndex = 0;

      while ((match = MARK_DELIMITER.exec(value)) !== null) {
        if (match.index > lastIndex) {
          tokens.push({
            kind: "node",
            node: { type: "text", value: value.slice(lastIndex, match.index) },
          });
        }
        tokens.push({ kind: "marker" });
        lastIndex = match.index + 2;
      }

      if (lastIndex < value.length) {
        tokens.push({
          kind: "node",
          node: { type: "text", value: value.slice(lastIndex) },
        });
      }
    }

    // Pair opening & closing `==` markers into `<mark class="note-highlight">`
    const nextChildren = [];
    let i = 0;
    while (i < tokens.length) {
      const token = tokens[i];
      if (token.kind !== "marker") {
        nextChildren.push(token.node);
        i++;
        continue;
      }

      // Find the matching closing marker
      let closeIdx = -1;
      for (let j = i + 1; j < tokens.length; j++) {
        if (tokens[j].kind === "marker") {
          closeIdx = j;
          break;
        }
      }

      const innerNodes =
        closeIdx !== -1
          ? tokens.slice(i + 1, closeIdx).map(t => t.node)
          : [];
      const hasContent = innerNodes.some(
        n => n.type !== "text" || n.value.trim().length > 0
      );

      if (closeIdx !== -1 && hasContent) {
        nextChildren.push({
          type: "element",
          tagName: "mark",
          properties: { className: ["note-highlight"] },
          children: innerNodes,
        });
        i = closeIdx + 1;
      } else {
        // Unmatched or empty `==`: keep literal text
        nextChildren.push({ type: "text", value: "==" });
        i++;
      }
    }

    node.children = nextChildren;
  };

  transform(tree);
};
