import {
  getConversationMoment,
  getReadingGoal,
  type ConversationMoment,
  type ReadingGoal,
} from "./reading";
import type { Level } from "./story-metadata";

export type ReadingActivity =
  | {
      kind: "companion";
      goal: ReadingGoal;
      space?: string;
      reader?: string;
      moment?: ConversationMoment;
    }
  | { kind: "conversation"; moment: ConversationMoment };

function idParam(value: unknown) {
  // Profiles created with a retry key use a digest, and earlier profiles use UUIDs.
  return typeof value === "string" &&
    /^(?:[\da-f]{64}|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.test(value)
    ? value
    : undefined;
}

export function getReadingActivity(
  query: Record<string, string | string[] | undefined>,
  adult: boolean,
): ReadingActivity | undefined {
  if (adult && query.juntos === "1") {
    const space = idParam(query.espacio);
    return {
      kind: "companion",
      goal: getReadingGoal(
        typeof query.objetivo === "string" ? query.objetivo : undefined,
      ),
      space,
      reader: space ? idParam(query.perfil) : undefined,
      moment: getConversationMoment(query.momento),
    };
  }
  const moment = getConversationMoment(query.conversar);
  if (moment) return { kind: "conversation", moment };
}

function withReaders(
  params: URLSearchParams,
  activity: Extract<ReadingActivity, { kind: "companion" }>,
) {
  if (!activity.space) return;
  params.set("espacio", activity.space);
  if (activity.reader) params.set("perfil", activity.reader);
}

export function storyActivityHref(
  route: "leer" | "practicar",
  story: string,
  level: Level,
  activity?: ReadingActivity,
) {
  const params = new URLSearchParams({ nivel: level });
  if (activity?.kind === "companion") {
    params.set("juntos", "1");
    params.set("objetivo", activity.goal);
    withReaders(params, activity);
    if (activity.moment) params.set("momento", activity.moment);
  } else if (activity?.kind === "conversation") {
    params.set("conversar", activity.moment);
  }
  return `/${route}/${story}?${params}`;
}

export function activityReturn(
  activity: ReadingActivity | undefined,
  story: string,
  level: Level,
  complete = false,
) {
  if (activity?.kind === "companion") {
    const params = new URLSearchParams({
      cuento: story,
      nivel: level,
      objetivo: activity.goal,
    });
    withReaders(params, activity);
    const moment = complete ? "despues" : activity.moment;
    if (moment) params.set("momento", moment);
    return {
      href: `/acompanar?${params}#leer-juntos`,
      label: complete ? "Cerrar en Acompañar" : "Volver a Acompañar",
    };
  }
  if (activity?.kind === "conversation") {
    return {
      href: `/herramientas?momento=${activity.moment}#tools-conversation`,
      label: "Volver a conversar",
    };
  }
}
