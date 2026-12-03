// A one-page original handout. Offsets are bytes because the entire fixture is ASCII.
export function handoutPdf() {
  const content =
    "BT /F1 14 Tf 40 700 Td (Luna descubre un puente de ramas.) Tj ET";
  const parts = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream",
  ];
  let file = "%PDF-1.4\n";
  const offsets = [0];
  for (const [i, body] of parts.entries()) {
    offsets.push(file.length);
    file += i + 1 + " 0 obj\n" + body + "\nendobj\n";
  }
  const start = file.length;
  file +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
      .join("");
  return Buffer.from(
    file +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
    "ascii",
  );
}
