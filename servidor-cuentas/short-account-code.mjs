import { createHash, randomInt } from "node:crypto";

export function shortAccountCode() {
  return randomInt(10_000_000_000).toString().padStart(10, "0");
}

// Scope short-code digests to an account and purpose. Existing long-code hashes stay valid.
export function accountCodeDigest(purpose, owner, code) {
  const value =
    code.length === 10 ? JSON.stringify([purpose, owner, code]) : code;
  return createHash("sha256").update(value).digest();
}
