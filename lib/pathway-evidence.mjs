export const pathwayEvidenceDays = 28;
export const evidenceWindow = pathwayEvidenceDays * 86_400_000;

export const firstTry = (result) =>
  Boolean(result.understood && result.attempts === 1);

export function practiceMode(results) {
  const latestTwo = results.slice(0, 2);
  if (latestTwo.length < 2) return "practica";
  if (latestTwo.every(firstTry)) return "reto";
  if (latestTwo.every((result) => !firstTry(result))) return "modelo";
  return "practica";
}
