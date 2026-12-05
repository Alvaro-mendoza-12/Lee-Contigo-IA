import type { Stage, WorkshopVariant } from "./learning";
import type { Mode, PathSkill } from "./reader-path";
import type { Support, workshopSkills } from "./weekly-plan";
import type { WorkshopCriterion } from "./literacy-workshop";

type Counts<Key extends string> = Record<Key | "insufficient", number>;

export type GroupReadingFocus = {
  stage: Stage;
  skill: PathSkill;
  readers: {
    id: string;
    alias: string;
    outcome: Mode | "insufficient";
    assigned: string[];
    observation?: {
      title: string;
      completedAt: number;
      location: Support | null;
      explanation: Support | null;
    };
  }[];
};

export type GroupWorkshopFocus = {
  stage: Stage;
  variant: WorkshopVariant;
  skill: WorkshopCriterion;
  readers: {
    id: string;
    alias: string;
    support: Support | null;
    completed: boolean;
    receivedSource: boolean;
    receivedNext: boolean;
  }[];
};

export type GroupReadingReport = {
  group: { id: string; name: string; course: string };
  editable: boolean;
  days: number;
  focus?: GroupReadingFocus;
  workshopFocus?: GroupWorkshopFocus;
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
      evidence?: (Counts<Support> & { skill: WorkshopCriterion })[];
    }[];
  }[];
};
