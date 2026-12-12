"use client";

import { SiteRecovery } from "@/components/site-recovery";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <SiteRecovery retry={retry} digest={error.digest} />;
}
