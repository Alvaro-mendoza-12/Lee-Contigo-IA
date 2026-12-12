type MatchModel = {
  kind: "match";
  total: number;
  available: number;
  container: "vaso" | "maceta";
};

type ShareModel = {
  kind: "share";
  total: number;
  reserved: number;
  unit: "litros" | "fundas";
  destinations: readonly [string, string, string];
};

type Measurement = {
  place: string;
  earlier: { context: string; value: number };
  current: { context: string; value: number };
};

type CompareModel = {
  kind: "compare";
  unit: "cm" | "minutos";
  instruction: string;
  measurements: readonly [Measurement, Measurement];
};

export type ProblemModel = MatchModel | ShareModel | CompareModel;

export function workshopProblemCheck(model: ProblemModel) {
  switch (model.kind) {
    case "match":
      return {
        prompt:
          "Junta las semillas con y sin recipiente. ¿Cuántas semillas hay en total?",
        value: model.total,
        expression: `${model.available} + ${model.total - model.available} = ${model.total} semillas`,
      };
    case "share": {
      const portion = (model.total - model.reserved) / 2;
      return {
        prompt: `Suma la parte reservada y las dos partes iguales. ¿${model.unit === "litros" ? "Cuántos" : "Cuántas"} ${model.unit} hay en total?`,
        value: model.total,
        expression: `${model.reserved} + ${portion} + ${portion} = ${model.total} ${model.unit}`,
      };
    }
    case "compare": {
      const [first, second] = model.measurements.map(
        ({ current }) => current.value,
      );
      const largest = Math.max(first, second);
      const smallest = Math.min(first, second);
      return {
        prompt: `Suma la diferencia a la medida menor. ¿Qué valor obtienes en ${model.unit}?`,
        value: largest,
        expression: `${smallest} + ${largest - smallest} = ${largest} ${model.unit}`,
      };
    }
  }
}
