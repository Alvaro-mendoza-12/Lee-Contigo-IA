import { pathwayCatalog, stageSkills } from "./pathway-catalog.mjs";
import {
  evidenceWindow,
  pathwayEvidenceDays,
  practiceMode,
} from "./pathway-evidence.mjs";
import { readingWeek } from "./weekly-reading.mjs";
import { workshopObservationSkills } from "./workshop-assignments.mjs";
import { latestGroupObservations } from "./reading-follow-up.mjs";

const workshops = ["escritura", "ortografia", "problemas"];

// The caller authorizes the group and provides the current, eligible profiles.
export function groupPathway(
  db,
  group,
  profiles,
  workspaceId,
  at,
  editable,
  focus,
  workshopFocus,
) {
  const focusedReaders = focus ? [] : null;
  const readers = new Map(
    profiles.map((member) => [
      member.id,
      {
        member,
        activities: new Map(),
        observations: new Map(),
        practices: new Map(),
      },
    ]),
  );
  const ids = JSON.stringify([...readers.keys()]);
  const withdrawn = new Set(
    db
      .prepare(
        `SELECT activity_key FROM reading_path_withdrawals
    WHERE workspace_id=?`,
      )
      .all(workspaceId)
      .map((row) => row.activity_key),
  );
  const catalog = pathwayCatalog.filter(({ key }) => !withdrawn.has(key));
  const since = at - evidenceWindow;
  const followUp = focus && latestGroupObservations(
    db,
    profiles.filter(({ level }) => level === focus.stage).map(({ id }) => id),
    workspaceId,
    at,
    catalog.filter(({ skill }) => skill === focus.skill).map(({ key }) => key),
  );
  for (const row of db
    .prepare(
      `
    SELECT t.profile_id AS profileId,c.activity_key AS key,t.attempts,t.understood,t.completed_at AS completedAt,t.rowid AS sortOrder
    FROM json_each(?) p JOIN learning_tasks t ON t.profile_id=p.value
    JOIN reading_path_materials c ON c.material_id=t.material_id
    JOIN learning_materials m ON m.id=t.material_id
    WHERE m.workspace_id=? AND m.withdrawn_at IS NULL
    ORDER BY t.completed_at DESC,t.rowid DESC
  `,
    )
    .all(ids, workspaceId)) {
    const { activities } = readers.get(row.profileId);
    if (!activities.has(row.key)) activities.set(row.key, row);
  }
  const week = readingWeek(at);
  const earliest = readingWeek(week.start - 21 * 86_400_000).id;
  for (const row of db
    .prepare(
      `
    SELECT profile_id AS profileId,skill,support FROM reading_week_observations
    WHERE profile_id IN (SELECT value FROM json_each(?)) AND week_id BETWEEN ? AND ?
      AND skill IN ('escritura','ortografia','problemas') ORDER BY week_id DESC
  `,
    )
    .all(ids, earliest, week.id)) {
    const { observations } = readers.get(row.profileId);
    if (!observations.has(row.skill)) observations.set(row.skill, row.support);
  }

  for (const row of db
    .prepare(
      `
    SELECT w.profile_id AS profileId,w.variant,w.completed_at AS completedAt,o.skill,o.support
    FROM json_each(?) ids JOIN learning_profiles p ON p.id=ids.value
    JOIN workshop_assignments w ON w.profile_id=p.id AND w.stage=p.level
    LEFT JOIN workshop_observations o ON o.assignment_id=w.id
      AND o.observed_at BETWEEN ? AND ? AND w.completed_at<=?
  `,
    )
    .all(ids, since, at, at)) {
    const { practices } = readers.get(row.profileId);
    if (!practices.has(row.variant))
      practices.set(row.variant, {
        completed: row.completedAt !== null,
        observed: new Map(),
      });
    if (row.skill)
      practices.get(row.variant).observed.set(row.skill, row.support);
  }

  const stages = Object.entries(stageSkills).flatMap(([stage, skills]) => {
    const members = profiles.filter(({ level }) => level === stage);
    if (!members.length) return [];
    const stageReaders = members.map(({ id }) => readers.get(id));
    return [
      {
        stage,
        readers: members.length,
        skills: skills
          .map((skill) => {
            const items = catalog.filter((item) => item.skill === skill);
            const counts = { modelo: 0, practica: 0, reto: 0, insufficient: 0 };
            for (const { activities, member } of stageReaders) {
              const evidence = items
                .map(({ key }) => activities.get(key))
                .filter(
                  (row) =>
                    row?.completedAt != null &&
                    row.completedAt >= since &&
                    row.completedAt <= at,
                )
                .sort(
                  (a, b) =>
                    b.completedAt - a.completedAt || b.sortOrder - a.sortOrder,
                );
              const outcome =
                evidence.length >= 2 ? practiceMode(evidence) : "insufficient";
              counts[outcome]++;
              if (stage === focus?.stage && skill === focus.skill) {
                const observation = followUp.get(member.id);
                focusedReaders.push({
                  id: member.id,
                  alias: member.alias,
                  outcome,
                  ...(observation && { observation }),
                  assigned: items
                    .filter(({ key }) => activities.has(key))
                    .map(({ key }) => key),
                });
              }
            }
            return {
              skill,
              ...counts,
              activities: items.map(({ key }) => ({
                key,
                assigned: stageReaders.filter(({ activities }) =>
                  activities.has(key),
                ).length,
              })),
            };
          })
          .sort((a, b) => b.modelo - a.modelo),
        observations: workshops.map((skill) => {
          const counts = {
            en_proceso: 0,
            juntos: 0,
            independiente: 0,
            insufficient: 0,
          };
          for (const { observations } of stageReaders)
            counts[observations.get(skill) ?? "insufficient"]++;
          return { skill, ...counts };
        }),
        workshops: ["primera", "nuevo"].flatMap((variant) => {
          const assigned = stageReaders.flatMap(({ practices }) =>
            practices.has(variant) ? [practices.get(variant)] : [],
          );
          if (!assigned.length) return [];
          const completed = assigned.filter((practice) => practice.completed);
          return [
            {
              stage,
              variant,
              assigned: assigned.length,
              completed: completed.length,
              evidence: workshopObservationSkills.map((skill) => {
                const counts = {
                  en_proceso: 0,
                  juntos: 0,
                  independiente: 0,
                  insufficient: 0,
                };
                for (const { observed } of completed)
                  counts[observed.get(skill) ?? "insufficient"]++;
                return { skill, ...counts };
              }),
            },
          ];
        }),
      },
    ];
  });
  return {
    group: { id: group.id, name: group.name, course: group.course },
    editable,
    days: pathwayEvidenceDays,
    stages,
    ...(focus && {
      focus: {
        stage: focus.stage,
        skill: focus.skill,
        readers: focusedReaders,
      },
    }),
    ...(workshopFocus && {
      workshopFocus: {
        ...workshopFocus,
        readers: [...readers.values()]
          .filter(({ member }) => member.level === workshopFocus.stage)
          .map(({ member, practices }) => ({
            id: member.id,
            alias: member.alias,
            support:
              practices
                .get(workshopFocus.variant)
                ?.observed.get(workshopFocus.skill) ?? null,
            completed: practices.get(workshopFocus.variant)?.completed ?? false,
            receivedSource: practices.has(workshopFocus.variant),
            receivedNext: practices.has(
              workshopFocus.variant === "primera" ? "nuevo" : "primera",
            ),
          })),
      },
    }),
  };
}
