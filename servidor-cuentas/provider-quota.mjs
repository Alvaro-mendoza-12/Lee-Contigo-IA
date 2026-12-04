import { createHash } from "node:crypto";
import { IdentityError } from "./store.mjs";

const windowMs = 10 * 60_000;
const callLimits = new Map([
  ["reading-tutor", 12],
  ["reading-help", 24],
  ["narration", 24],
]);
const narrationCharacters = 8000;

function bucket(subject, feature, unit) {
  return createHash("sha256")
    .update(`provider:${feature}:${unit}:${subject}`)
    .digest("hex");
}

export function createProviderQuota(db, now, transaction) {
  const increment = db.prepare(`
    INSERT INTO rate_limits (bucket, attempts, until_ms) VALUES (?, ?, ?)
    ON CONFLICT(bucket) DO UPDATE SET
      attempts=CASE WHEN until_ms<=? THEN excluded.attempts ELSE attempts+excluded.attempts END,
      until_ms=CASE WHEN until_ms<=? THEN excluded.until_ms ELSE until_ms END
    RETURNING attempts, until_ms
  `);
  const remove = db.prepare("DELETE FROM rate_limits WHERE bucket=?");

  function reserve(input, activeSubject) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new IdentityError(400, "invalid_input");
    const { feature, characters } = input;
    const narration = feature === "narration";
    if (
      !callLimits.has(feature) ||
      Object.keys(input).some(
        (key) => key !== "feature" && !(narration && key === "characters"),
      ) ||
      (narration &&
        (!Number.isSafeInteger(characters) ||
          characters < 1 ||
          characters > narrationCharacters))
    )
      throw new IdentityError(400, "invalid_input");

    return transaction(() => {
      const subject = activeSubject();
      const time = now();
      const limits = [["calls", 1, callLimits.get(feature)]];
      if (narration)
        limits.push(["characters", characters, narrationCharacters]);
      for (const [unit, cost, maximum] of limits) {
        const used = increment.get(
          bucket(subject, feature, unit),
          cost,
          time + windowMs,
          time,
          time,
        );
        if (used.attempts > maximum)
          throw new IdentityError(
            429,
            "rate_limited",
            Math.ceil((used.until_ms - time) / 1000),
          );
      }
      return { allowed: true };
    });
  }

  function forget(subject) {
    for (const feature of callLimits.keys())
      remove.run(bucket(subject, feature, "calls"));
    remove.run(bucket(subject, "narration", "characters"));
  }

  return { reserve, forget };
}
