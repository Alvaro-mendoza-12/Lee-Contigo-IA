import { version } from "@/package.json";

export function releaseInfo() {
  const revision =
    process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.LEECONTIGO_RELEASE_COMMIT;
  const commit = revision && /^[0-9a-f]{40}$/i.test(revision) ? revision : null;
  return { product: "LeeContigo", version, commit };
}
