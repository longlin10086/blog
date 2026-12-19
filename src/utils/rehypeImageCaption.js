const SLUG_LIKE_ALT = /^[a-zA-Z0-9._-]+$/;

/**
 * Resolve a visible caption for an image node:
 * 1. Explicit Markdown title (`![alt](url "caption")`) always wins, and the
 *    `title` attribute is removed from `<img>` to avoid redundant browser
 *    tooltips.
 * 2. Otherwise, descriptive `alt` text (containing spaces or non-ASCII text
 *    such as Chinese) is used as the caption, while bare filename-like slugs
 *    (e.g. `osaka`, `new-year-hope`, `373`) are left uncaptioned.
 */
function resolveCaption(imgNode) {
  const props = imgNode.properties ?? {};
  const rawTitle = typeof props.title === "string" ? props.title.trim() : "";
  if (rawTitle) {
    delete props.title;
    if (typeof props.alt !== "string" || !props.alt.trim()) {
      props.alt = rawTitle;
    }
    return rawTitle;
  }

  const rawAlt = typeof props.alt === "string" ? props.alt.trim() : "";
  if (rawAlt && !SLUG_LIKE_ALT.test(rawAlt)) {
    return rawAlt;
  }

  return "";
}

function isWhitespaceText(node) {
  return node.type === "text" && node.value.trim() === "";
}

/**
 * Return `{ imgNode, mediaChild }` if a `<p>` contains only a standalone
 * `<img>` or `<a><img></a>` (ignoring surrounding whitespace).
 */
function extractStandaloneImage(pNode) {
  if (!Array.isArray(pNode.children)) return null;
  const meaningful = pNode.children.filter(child => !isWhitespaceText(child));
  if (meaningful.length !== 1) return null;

  const only = meaningful[0];
  if (only.type === "element" && only.tagName === "img") {
    return { imgNode: only, mediaChild: only };
  }

  if (
    only.type === "element" &&
    only.tagName === "a" &&
    Array.isArray(only.children)
  ) {
    const linkChildren = only.children.filter(
      child => !isWhitespaceText(child)
    );
    if (
      linkChildren.length === 1 &&
      linkChildren[0].type === "element" &&
      linkChildren[0].tagName === "img"
    ) {
      return { imgNode: linkChildren[0], mediaChild: only };
    }
  }

  return null;
}

/**
 * Rehype plugin that upgrades standalone captioned Markdown images from
 * `<p><img ...></p>` to semantic `<figure class="image-figure">` with a
 * centered `<figcaption class="image-caption">` below the image.
 */
export const rehypeImageCaption = () => tree => {
  const transform = node => {
    if (!node || !Array.isArray(node.children)) return;
    if (node.type === "element" && node.tagName === "figure") return;

    node.children = node.children.map(child => {
      if (child.type === "element" && child.tagName === "p") {
        const extracted = extractStandaloneImage(child);
        if (extracted) {
          const { imgNode, mediaChild } = extracted;
          const caption = resolveCaption(imgNode);
          if (caption) {
            return {
              type: "element",
              tagName: "figure",
              properties: { className: ["image-figure"] },
              children: [
                mediaChild,
                {
                  type: "element",
                  tagName: "figcaption",
                  properties: { className: ["image-caption"] },
                  children: [{ type: "text", value: caption }],
                },
              ],
            };
          }
        }
      }

      transform(child);
      return child;
    });
  };

  transform(tree);
};
