"use client";

import { useSyncExternalStore } from "react";
import {
  readSequenceProgress,
  sequenceStoryCount,
  subscribeToSequenceProgress,
} from "@/lib/sequence-progress";

export function SequenceProgressLabel({ scope }: { scope: string }) {
  const completed = useSyncExternalStore(
    subscribeToSequenceProgress,
    () => readSequenceProgress(scope),
    () => 0,
  );
  if (completed === 0) return null;
  return (
    <span>
      {completed === sequenceStoryCount
        ? "Práctica terminada · Puedes repetirla"
        : `${completed} de ${sequenceStoryCount} completadas · Continuar`}
    </span>
  );
}
