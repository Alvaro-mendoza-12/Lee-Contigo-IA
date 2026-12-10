export const stages = {
  inicial: {
    name: "Primeras palabras",
    ages: "Referencia de 6 a 7 años",
    skill: "Reconocer sonidos, separar sílabas y leer palabras cortas.",
  },
  fluidez: {
    name: "Leer con fluidez",
    ages: "Referencia de 8 a 9 años",
    skill: "Releer una frase, deducir vocabulario y explicar lo que sucede.",
  },
  interpretacion: {
    name: "Interpretar textos",
    ages: "Referencia de 10 a 12 años",
    skill: "Contrastar ideas y justificar una interpretación con el texto.",
  },
} as const;
export type Stage = keyof typeof stages;
export type WorkshopVariant = "primera" | "nuevo";
export type WorkshopAssignment = {
  id: string;
  stage: Stage;
  variant: WorkshopVariant;
  assignedAt: number;
  completedAt: number | null;
};
export type ReaderParentConsent = {
  version: string;
  acceptedAt: number;
  revokedAt: number | null;
};
export type LearningProfile = {
  syntheticDeclaredAt?: number | null;
  parentConsent?: ReaderParentConsent | null;
  schoolReader?: boolean;
  schoolConsent?: ReaderParentConsent;
  processingAllowed?: boolean;
  id: string;
  alias: string;
  level: Stage;
  groupId: string | null;
  guardianId?: string | null;
  archived: number;
  assigned: number;
  finished: number;
  understood: number;
  booksFinished?: number;
  /** Sign-in name chosen by the adult. The password never leaves the account service. */
  username?: string;
};
export function allowsReaderProcessing(profile: LearningProfile) {
  return profile.processingAllowed ?? profile.syntheticDeclaredAt != null;
}

export function readingsForReview(
  profile: Pick<LearningProfile, "finished" | "understood" | "booksFinished">,
) {
  return Math.max(
    0,
    profile.finished - profile.understood - (profile.booksFinished ?? 0),
  );
}

export function readingGroupProgress(
  profiles: readonly LearningProfile[],
  groupId: string,
) {
  const progress = { readers: 0, assigned: 0, finished: 0, review: 0 };
  for (const profile of profiles) {
    if (
      profile.groupId !== groupId ||
      profile.archived ||
      !allowsReaderProcessing(profile)
    )
      continue;
    progress.readers++;
    progress.assigned += profile.assigned;
    progress.finished += profile.finished;
    progress.review += readingsForReview(profile);
  }
  return progress;
}
export type LearningGroup = {
  id: string;
  name: string;
  course: string;
  teacher: string | null;
};
export type MaterialSummary = {
  id: string;
  title: string;
  level: Stage;
  origin: "mine" | "workspace" | "unattributed" | "editorial";
  format?: "book";
};
export type LibraryMaterial = Omit<MaterialSummary, "origin"> & {
  passage: string;
} & (
    | { format: "book" }
    | {
        format?: undefined;
        question: string;
        choices: string[];
        correct: number;
        hint: string;
      }
  );
export type Dashboard = {
  role: "owner" | "guardian" | "teacher";
  kind: "school" | "family";
  personal?: boolean;
  active: boolean;
  groupsFull?: boolean;
  realReadersEnabled?: boolean;
  schoolReadersEnabled?: boolean;
  booksEnabled?: boolean;
  groups: LearningGroup[];
  profiles: LearningProfile[];
  team: { subject: string; email: string }[];
  materials: MaterialSummary[];
};
export type TaskResult = {
  title: string;
  level: Stage;
  attempts: number;
  understood: number | null;
  format?: "book";
  completedAt: number | null;
};
export type ChildTask = TaskResult & {
  id: string;
  skill?: string;
  vocabulary?: { word: string; meaning: string };
};
export type ChildWork = {
  scope: string;
  weekGoal?: { target: number; finished: number } | null;
  revision: string;
  alias: string;
  level: Stage;
  tasks: ChildTask[];
  workshopAssignments?: WorkshopAssignment[];
  upcoming?: { title: string; opensAt: number }[];
  activity:
    | (ChildTask & { format: "book"; passage: string })
    | (ChildTask & {
        format?: undefined;
        passage: string;
        guide?: {
          skill: string;
          genre: string;
          word: string;
          meaning: string;
          extension: string;
        } | null;
        question: string;
        reviewedEditorialKey?: string;
        isFollowUp?: boolean;
        choices: string[];
        hint: string | null;
        retryPrompt?: string | null;
        review?: { expected: string; explanation: string | null } | null;
      })
    | null;
};
export const samples = {
  inicial: {
    title: "Lola mira la luna",
    passage:
      "Lola sale al patio. Mira la luna. Da una palmada con cada sílaba al decir lu-na. Lola dibuja una luna de papel.",
    question: "¿Qué otra palabra empieza con el sonido «lu» de luna?",
    choices: ["Lupa", "Mesa", "Pato"],
    correct: 0,
    hint: "Di despacio «lu-na» y después cada palabra. Escucha el primer sonido.",
  },
  fluidez: {
    title: "Un sendero entre las hojas",
    passage:
      "Al salir del huerto, Inés encontró un sendero cubierto de hojas. Apenas se veía el camino. Barrió una parte con una rama y pudo seguir las huellas del perro hasta su casa.",
    question: "¿Qué significa «sendero» en esta lectura?",
    choices: [
      "Una herramienta del huerto",
      "Un camino por donde pasar",
      "Un animal que deja huellas",
    ],
    correct: 1,
    hint: "Relee la segunda frase. Busca otra palabra que nombre el lugar por el que camina Inés.",
  },
  interpretacion: {
    title: "Dos macetas y una pregunta",
    passage:
      "Dos macetas recibían la misma cantidad de agua. La planta junto a la ventana creció más. «Es por la luz», dijo Ana. Luis observó que también eran semillas de especies distintas. Propusieron repetir la prueba con semillas iguales.",
    question: "¿Por qué serviría repetir la prueba con semillas iguales?",
    choices: [
      "Para dejar de regar una maceta",
      "Para asegurar que ambas crezcan igual",
      "Para comprobar mejor si influye la luz",
    ],
    correct: 2,
    hint: "Piensa qué dos cosas eran distintas en la primera prueba y cuál quieren comparar.",
  },
} as const;
