export function readingSentences(text: string): string[] {
  const paragraphs = text.split(/\r?\n\s*\r?\n/u);
  const segmenter =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter("es", { granularity: "sentence" })
      : null;
  return paragraphs.flatMap((paragraph) => {
    const sentences = segmenter
      ? Array.from(segmenter.segment(paragraph), ({ segment }) => segment)
      : paragraph.split(/(?<=[.!?…])\s+/u);
    return sentences.map((sentence) => sentence.trim()).filter(Boolean);
  });
}
