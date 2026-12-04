"use client";

import { SiteRecovery } from "@/components/site-recovery";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <SiteRecovery retry={retry} />;
}
