export const classroomBookMaxPages = 15;
export const classroomBookMaxCharacters = 12000;
const charactersPerPage = 620;

export function paginateClassroomBook(text) {
  const pages = [];
  let rest = text.replace(/\r\n?/g, "\n").trim();
  while (rest.length > charactersPerPage) {
    const limit = rest.slice(0, charactersPerPage + 1);
    const paragraphEnd = limit.lastIndexOf("\n\n");
    const whitespace = limit.search(/\s\S*$/u);
    let boundary =
      paragraphEnd >= charactersPerPage / 2
        ? paragraphEnd
        : whitespace > 0
          ? whitespace
          : charactersPerPage;
    const next = rest.charCodeAt(boundary);
    if (next >= 0xdc00 && next <= 0xdfff) boundary--;
    pages.push(rest.slice(0, boundary).trimEnd());
    rest = rest.slice(boundary).trimStart();
  }
  if (rest) pages.push(rest);
  return pages;
}
