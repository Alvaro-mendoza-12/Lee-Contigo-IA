import type { Stage, WorkshopVariant } from "./learning";
import type { Mode, PathSkill } from "./reader-path";
import type { Support, workshopSkills } from "./weekly-plan";

type Counts<Key extends string> = Record<Key | "insufficient", number>;

export type GroupReadingFocus = {
  stage: Stage;
  skill: PathSkill;
  readers: {
    id: string;
    alias: string;
    outcome: Mode | "insufficient";
    assigned: string[];
  }[];
};

export type GroupReadingReport = {
  group: { id: string; name: string; course: string };
  editable: boolean;
  days: number;
  focus?: GroupReadingFocus;
  stages: {
    stage: Stage;
    readers: number;
    skills: (Counts<Mode> & {
      skill: PathSkill;
      activities: { key: string; assigned: number }[];
    })[];
    observations: (Counts<Support> & {
      skill: (typeof workshopSkills)[number];
    })[];
    workshops: {
      stage: Stage;
      variant: WorkshopVariant;
      assigned: number;
      completed: number;
    }[];
  }[];
};
