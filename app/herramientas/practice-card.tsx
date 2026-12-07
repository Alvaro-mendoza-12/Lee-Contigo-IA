"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  readPracticeProgress,
  subscribeToPracticeProgress,
} from "@/lib/practice-progress";
import { SequenceProgressLabel } from "./ordenar/progress-label";
import styles from "./tools.module.css";

export type PracticeLesson = {
  id: string;
  title: string;
  href: string;
  finish: number;
};

export function PracticeCard({
  id,
  href,
  title,
  description,
  scope,
  lessons,
  children,
}: {
  id: string;
  href: string;
  title: string;
  description: string;
  scope: string;
  lessons?: PracticeLesson[];
  children: ReactNode;
}) {
  const snapshot = useSyncExternalStore(
    subscribeToPracticeProgress,
    () =>
      lessons
        ?.map((lesson) => readPracticeProgress(scope, lesson.id))
        .join(",") ?? "",
    () => "",
  );
  const steps = snapshot.split(",").map(Number);
  const completed =
    lessons?.filter((lesson, index) => steps[index] >= lesson.finish).length ??
    0;
  const resume = lessons?.find(
    (lesson, index) => steps[index] > 0 && steps[index] < lesson.finish,
  );
  const next =
    completed > 0 && !resume
      ? lessons?.find((_, index) => steps[index] === 0)
      : undefined;

  return (
    <Link
      className={styles.workshop}
      href={resume?.href ?? next?.href ?? href}
      aria-labelledby={`practica-${id}`}
      aria-describedby={`descripcion-${id}`}
    >
      <span className={styles.icon}>{children}</span>
      <span className={styles.workshopCopy}>
        <strong id={`practica-${id}`}>{title}</strong>
        <span id={`descripcion-${id}`}>
          {description}
          <span className={styles.practiceProgress}>
            {id === "ordenar" && <SequenceProgressLabel scope={scope} />}
            {resume
              ? `Retomar «${resume.title}»`
              : completed > 0
                ? `${completed} de ${lessons?.length} prácticas terminadas`
                : null}
            {next && ` · Sigue con «${next.title}»`}
          </span>
        </span>
      </span>
      <ArrowRight aria-hidden="true" size={18} />
    </Link>
  );
}
