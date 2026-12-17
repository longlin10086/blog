/**
 * Estimate CJK + Latin word count and reading time for an article body.
 */
export function getReadingStats(rawBody: string | undefined): {
  words: number;
  minutes: number;
} {
  if (!rawBody) return { words: 0, minutes: 1 };

  // Strip code blocks, HTML comments, markdown links/images, and formatting symbols
  const cleaned = rawBody
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_`~=-]/g, " ");

  const cjkChars = (cleaned.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? []).length;
  const latinWords = (
    cleaned
      .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
      .match(/[A-Za-z0-9]+/g) ?? []
  ).length;

  const words = cjkChars + latinWords;
  // ~360 CJK chars/min or ~220 Latin words/min -> balanced reading pace
  const minutes = Math.max(1, Math.round(cjkChars / 360 + latinWords / 220));
  return { words, minutes };
}
