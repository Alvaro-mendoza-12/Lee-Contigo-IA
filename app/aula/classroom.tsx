"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Star, BookOpen, GraduationCap, Printer } from "lucide-react";
import {
  pathwayCatalog,
  skillNames,
  stageSkills,
  interests,
} from "@/lib/pathway-catalog.mjs";
import { stages, type Stage } from "@/lib/learning";
import {
  demoRoom,
  emptyRoom,
  monday,
  reader,
  recommend,
  storage,
  type Room,
  type Reader,
} from "@/lib/local-classroom";
import {
  pilotReading,
  pilotSkills,
  type PilotSkill,
} from "@/lib/pilot-reading";
import { Calibration } from "./piloto/calibrar/calibration";
import { PdfFragment } from "./pdf-fragment";
import { Practice } from "./practice";
const tabs = ["Mi camino", "Aula", "Materiales", "Informe", "Piloto"];
const dayLabel = (t: number) => new Date(t).toLocaleDateString("es-PE");
function week(t: number, i: number) {
  const d = new Date(monday(t));
  d.setDate(d.getDate() - 7 * i);
  return d.getTime();
}
export default function Classroom({ start = 1 }: { start?: number }) {
  const [local, save] = useState<Room>(),
    [demo, preview] = useState<Room>(),
    [error, warn] = useState(""),
    [tab, select] = useState(start),
    [active, open] = useState(""),
    [now, time] = useState(0);
  const [text, write] = useState(""),
    [title, name] = useState(""),
    [target, to] = useState("current"),
    [form, show] = useState<"a" | "b">("a");
  useEffect(() => {
    const t = window.setTimeout(() => {
      time(new Date().getTime());
      try {
        const v = localStorage.getItem(storage);
        const parsed = v ? JSON.parse(v) : null;
        save(parsed?.readers?.[parsed.current] ? parsed : emptyRoom());
      } catch {
        save(emptyRoom());
        warn("No se pudo leer el aula guardada.");
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const data = demo ?? local;
  if (!data) return <p className="container">Abriendo el aula…</p>;
  const { readers, current, materials } = data,
    r = readers[current],
    begin = monday(now);
  const route = recommend(r, now),
    items = [...pathwayCatalog, ...materials],
    item = items.find((a) => a.key === active);
  const count = r.results.filter((a) => a.completedAt >= begin).length;
  const levelItems = pathwayCatalog.filter((a) => a.level === r.level);
  const pending = items.filter((a) => r.assigned.includes(a.key));
  const next = pending[0] ?? route.next ?? levelItems[0];
  const group = readers.filter((a) => a.group === r.group);
  const titleOf = (key: string) =>
    items.find((a) => a.key === key)?.title ?? "Material retirado";
  function update(changes: Partial<Room>) {
    const value = { ...data!, ...changes };
    time(new Date().getTime());
    if (demo) {
      preview(value);
      return;
    }
    save(value);
    try {
      localStorage.setItem(storage, JSON.stringify(value));
      warn("");
    } catch {
      warn("Sin espacio para guardar. Descarga el informe antes de salir.");
    }
  }
  function patch(changes: Partial<Reader>) {
    update({
      readers: readers.map((a) => (a === r ? { ...a, ...changes } : a)),
    });
  }
  function assign(key: string) {
    update({
      readers: readers.map((a) =>
        (target === "group" ? a.group === r.group : target === "all" || a === r)
          ? { ...a, assigned: [...new Set([...a.assigned, key])] }
          : a,
      ),
    });
  }
  function enter(i: number) {
    select(i);
    open("");
    window.scrollTo(0, 0);
  }
  function play(key: string) {
    open(key);
    window.scrollTo(0, 0);
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "lectura-local.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const probe = pilotReading[r.level][form];
  const options = Object.entries(stages).map(([key, s]) => (
    <option key={key} value={key}>
      {s.name}
    </option>
  ));
  const support = ["Sin observar", "Con ayuda", "Con pista", "Sin ayuda"];
  return (
    <div className="lab container">
      <div className="tools noprint">
        <strong>
          {demo ? "Ejemplo ficticio · cambios temporales" : "Aula local"}
        </strong>
        <button
          className="quiet"
          onClick={() => {
            preview(demo ? undefined : demoRoom(new Date().getTime()));
            open("");
            write("");
            name("");
            to("current");
            time(new Date().getTime());
          }}
        >
          {demo ? "Volver a mis datos" : "Probar con ejemplos"}
        </button>
        <label>
          Lector{" "}
          <select
            value={current}
            onChange={(e) => {
              update({ current: +e.target.value });
              open("");
            }}
          >
            {readers.map((a, i) => (
              <option value={i} key={i}>
                {a.alias} · {a.group}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <nav className="tools tabs noprint" aria-label="Actividades del aula">
        {tabs.map((s, i) => (
          <button
            key={s}
            aria-pressed={tab === i && !item}
            onClick={() => enter(i)}
          >
            {s}
          </button>
        ))}
      </nav>
      {item ? (
        <Practice
          key={item.key}
          item={item}
          back={() => enter(0)}
          finish={(result) =>
            patch({
              results: [result, ...r.results],
              assigned: r.assigned.filter((k) => k !== item.key),
            })
          }
        />
      ) : (
        <>
          {tab === 0 && (
            <>
              <section className="sheet lead">
                <p className="tag">
                  {stages[r.level].name} · {r.alias}
                </p>
                <div className="trail-title">
                  <h1>Mi camino de lectura</h1>
                  <span aria-hidden="true" className="trail-luma" />
                </div>
                <div className="stars">
                  {Array.from({ length: r.goal }, (_, i) => (
                    <Star
                      key={i}
                      size={30}
                      fill={i < count ? "#ffca51" : "white"}
                      color={i < count ? "#ac6507" : "#998dca"}
                    />
                  ))}
                </div>
                <p>
                  {count} de {r.goal} lecturas esta semana{" "}
                  {count >= r.goal ? " · ¡Meta alcanzada!" : ""}
                </p>
                <button onClick={() => play(next.key)}>
                  <BookOpen size={18} />{" "}
                  {pending.length ? "Asignada" : "Siguiente"} · {next.title} →
                </button>
              </section>
              {pending.length > 0 && (
                <section className="sheet">
                  <h2>Mis pendientes</h2>
                  {pending.map((a) => (
                    <button key={a.key} onClick={() => play(a.key)}>
                      {a.title}
                    </button>
                  ))}
                </section>
              )}
              <section className="sheet">
                <h2>Elige tu etapa</h2>
                <div className="tools">
                  {Object.entries(stages).map(([k, s]) => (
                    <button
                      key={k}
                      aria-pressed={k === r.level}
                      onClick={() => patch({ level: k as Stage, focus: "" })}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
                <p>{stages[r.level].skill}</p>
                <div className="grid">
                  {levelItems.map((a, i) => (
                    <button
                      className="activity"
                      onClick={() => play(a.key)}
                      key={a.key}
                    >
                      <small>
                        {r.results.some((e) => e.key === a.key)
                          ? "✓ Leído"
                          : String(i + 1).padStart(2, "0")}{" "}
                        · {a.genre}
                      </small>
                      {a.title}
                      <small>{a.topic}</small>
                    </button>
                  ))}
                </div>
              </section>
              <div className="tools">
                <Link href="/herramientas">Más ejercicios →</Link>
                <Link href="/taller-lectura">Taller de escritura →</Link>
                <Link href="/crear/escenas">Inventar un cuento →</Link>
              </div>
            </>
          )}
          {tab === 1 && (
            <>
              <section className="sheet lead">
                <p className="tag">Para familias y docentes</p>
                <h1>Aula de práctica</h1>
                <p>
                  Usa apodos inventados. Quien use este navegador podrá ver el
                  trabajo guardado. No escribas datos personales.
                </p>
                <Link href="/?demo=1">Explorar todos los cuentos</Link>{" "}
                <Link href="/?demo=0">Volver al progreso habitual</Link>
                <br />
                <button onClick={() => enter(0)}>
                  Leer como {r.alias} →
                </button>{" "}
                <Link href="/acompanar">Preparar una conversación</Link>
              </section>
              <section className="sheet">
                <h2>
                  <GraduationCap /> Lectores y grupos
                </h2>
                <div className="tools">
                  {readers.map((a, i) => (
                    <button
                      key={i}
                      aria-pressed={i === current}
                      onClick={() => update({ current: i })}
                    >
                      {a.alias} · {a.group}
                    </button>
                  ))}
                </div>
                <form
                  className="tools"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget),
                      alias = String(f.get("alias")).trim(),
                      group = String(f.get("group")).trim();
                    if (!alias || !group) return;
                    update({
                      current: readers.length,
                      readers: [
                        ...readers,
                        reader(alias, group, f.get("level") as Stage),
                      ],
                    });
                    e.currentTarget.reset();
                  }}
                >
                  <label>
                    Apodo
                    <input
                      required
                      pattern=".*\S.*"
                      maxLength={25}
                      name="alias"
                      placeholder="Sol"
                    />
                  </label>
                  <label>
                    Grupo
                    <input
                      required
                      maxLength={26}
                      name="group"
                      defaultValue={r.group}
                      key={r.group}
                    />
                  </label>
                  <label>
                    Etapa<select name="level">{options}</select>
                  </label>
                  <button>Agregar lector</button>
                </form>
              </section>
              <section className="sheet">
                <h2>Orientar a {r.alias}</h2>
                <div className="tools">
                  <label>
                    Etapa
                    <select
                      value={r.level}
                      onChange={(e) =>
                        patch({ level: e.target.value as Stage, focus: "" })
                      }
                    >
                      {options}
                    </select>
                  </label>
                  <label>
                    Interés
                    <select
                      value={r.interest}
                      onChange={(e) => patch({ interest: e.target.value })}
                    >
                      <option value="">Cualquiera</option>
                      {interests.map((i) => (
                        <option key={i}>{i}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Habilidad
                    <select
                      value={r.focus}
                      onChange={(e) => patch({ focus: e.target.value })}
                    >
                      <option value="">Según el avance</option>
                      {stageSkills[r.level].map((s) => (
                        <option value={s} key={s}>
                          {skillNames[s as keyof typeof skillNames]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Meta semanal
                    <select
                      value={r.goal}
                      onChange={(e) => patch({ goal: +e.target.value })}
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                        <option value={i} key={i}>
                          {i} lecturas
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <h3>{skillNames[route.signal.skill]}</h3>
                <p>
                  {route.basis} {route.support}
                </p>
                <p>{route.teaching.cue}</p>
                <button onClick={() => enter(2)}>
                  Asignar actividades
                </button>{" "}
                <button className="quiet" onClick={() => enter(3)}>
                  Revisar informe
                </button>
              </section>
              <section className="sheet">
                <h2>Datos del aula</h2>
                <button
                  className="quiet"
                  onClick={() => {
                    if (
                      confirm("¿Retirar este lector y sus resultados del aula?")
                    )
                      update({
                        readers:
                          readers.length === 1
                            ? emptyRoom().readers
                            : readers.filter((a) => a !== r),
                        current: 0,
                      });
                  }}
                >
                  Retirar a {r.alias}
                </button>
                {!demo && (
                  <button
                    className="quiet"
                    onClick={() => {
                      if (
                        confirm(
                          "¿Borrar los lectores, materiales y resultados del aula local? Los cuentos y XP se mantienen.",
                        )
                      ) {
                        localStorage.removeItem(storage);
                        save(emptyRoom());
                        write("");
                        name("");
                      }
                    }}
                  >
                    Borrar aula local
                  </button>
                )}
              </section>
            </>
          )}
          {tab === 2 && (
            <>
              <section className="sheet">
                <h1>Materiales</h1>
                <label>
                  Asignar a{" "}
                  <select value={target} onChange={(e) => to(e.target.value)}>
                    <option value="current">{r.alias}</option>
                    <option value="group">Grupo {r.group}</option>
                    <option value="all">Toda el aula</option>
                  </select>
                </label>
                <p>
                  Las asignaciones aparecen en «Mi camino» al elegir al lector
                  en este dispositivo.
                </p>
                {items.map((a) => (
                  <div className="row" key={a.key}>
                    <div>
                      <strong>{a.title}</strong>
                      <small>
                        {"skill" in a
                          ? skillNames[a.skill as keyof typeof skillNames]
                          : "Texto propio"}{" "}
                        {route.next?.key === a.key ? " · Sugerencia" : ""}
                      </small>
                    </div>
                    <button className="quiet" onClick={() => play(a.key)}>
                      Leer
                    </button>
                    <button onClick={() => assign(a.key)}>
                      {readers.filter((b) => b.assigned.includes(a.key)).length
                        ? "Asignados: " +
                          readers.filter((b) => b.assigned.includes(a.key))
                            .length +
                          " · Añadir"
                        : "Asignar"}
                    </button>
                    {!("skill" in a) && (
                      <button
                        className="quiet"
                        onClick={() => {
                          if (
                            confirm(
                              "¿Retirar el material y sus asignaciones pendientes?",
                            )
                          )
                            update({
                              materials: materials.filter((m) => m !== a),
                              readers: readers.map((b) => ({
                                ...b,
                                assigned: b.assigned.filter((k) => k !== a.key),
                              })),
                            });
                        }}
                      >
                        Retirar
                      </button>
                    )}
                  </div>
                ))}
              </section>
              <section className="sheet">
                <h2>Incorporar un texto</h2>
                <p>
                  Usa material propio o autorizado. El PDF se procesa en este
                  dispositivo.
                </p>
                <PdfFragment
                  book
                  onUse={(fragment) => {
                    write(fragment);
                    return true;
                  }}
                />
                <label>
                  Título
                  <input
                    maxLength={90}
                    value={title}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <label>
                  Texto o fragmento
                  <textarea
                    rows={7}
                    maxLength={12000}
                    value={text}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <button
                  disabled={!title.trim() || !text.trim()}
                  onClick={() => {
                    update({
                      materials: [
                        { key: crypto.randomUUID(), title, passage: text },
                        ...materials,
                      ],
                    });
                    name("");
                    write("");
                  }}
                >
                  Guardar en materiales
                </button>
              </section>
            </>
          )}
          {tab === 3 && (
            <>
              <section className="sheet">
                <p className="tag">
                  {demo ? "Datos ficticios" : "Avance local"} · {r.group}
                </p>
                <h1>Informe de {r.alias}</h1>
                <p>
                  Este registro corresponde a las lecturas de «Mi camino» y a
                  las observaciones del acompañante.
                </p>
                <div className="tools noprint">
                  <button onClick={() => window.print()}>
                    <Printer size={18} /> Imprimir o guardar PDF
                  </button>
                  <button className="quiet" onClick={download}>
                    Descargar datos
                  </button>
                </div>
                <div className="grid">
                  {[3, 2, 1, 0].map((i) => {
                    const w = week(now, i);
                    return (
                      <div key={w} className="stat">
                        <small>Semana del {dayLabel(w)}</small>
                        <strong>
                          {
                            r.results.filter(
                              (e) =>
                                e.completedAt >= w &&
                                e.completedAt < week(now, i - 1),
                            ).length
                          }{" "}
                          lecturas
                        </strong>
                        {r.minutes[w] ?? 0} min<p>{r.notes[w]}</p>
                      </div>
                    );
                  })}
                </div>
                <label>
                  Minutos observados esta semana
                  <input
                    type="number"
                    min={0}
                    max={10080}
                    value={r.minutes[begin] ?? ""}
                    onChange={(e) =>
                      patch({
                        minutes: {
                          ...r.minutes,
                          [begin]: Math.min(
                            10080,
                            Math.max(0, +e.target.value),
                          ),
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Observación semanal · lectura, escritura y taller
                  <textarea
                    maxLength={900}
                    value={r.notes[begin] ?? ""}
                    onChange={(e) =>
                      patch({ notes: { ...r.notes, [begin]: e.target.value } })
                    }
                  />
                </label>
                <h2>Habilidades · últimos 28 días</h2>
                <p>
                  Se consideran los últimos tres textos distintos por habilidad.
                  El grupo reúne a {group.length} lectores.
                </p>
                {Object.entries(skillNames).map(([key, label]) => {
                  const progress = (a: Reader) =>
                    [
                      ...new Set(
                        a.results
                          .filter(
                            (e) =>
                              now - e.completedAt < 28 * 86400000 &&
                              pathwayCatalog.some(
                                (p) => p.key === e.key && p.skill === key,
                              ),
                          )
                          .map((e) => e.key),
                      ),
                    ]
                      .slice(0, 3)
                      .map((k) => a.results.find((e) => e.key === k)!);
                  const attempts = progress(r);
                  const needs = group.filter(
                    (a) =>
                      progress(a)
                        .slice(0, 2)
                        .filter((e) => !e.understood || e.attempts > 1)
                        .length === 2,
                  );
                  const model = pathwayCatalog.find(
                    (p) => p.skill === key && p.mode === "modelo",
                  );
                  return (
                    <div key={key} className="row">
                      <div>
                        <strong>{label}</strong>
                        <small>
                          {attempts
                            .map((e) =>
                              !e.understood
                                ? "Conversar"
                                : e.attempts > 1
                                  ? "Con pista"
                                  : "Sin ayuda",
                            )
                            .join(" · ") || "Sin muestras"}{" "}
                          · Grupo:{" "}
                          {group.filter((a) => progress(a).length).length} con
                          evidencia
                        </small>
                        {needs.length > 0 && (
                          <small>
                            Refuerzo: {needs.map((b) => b.alias).join(", ")}
                          </small>
                        )}
                      </div>
                      {model && needs.length > 0 && (
                        <button
                          onClick={() => {
                            update({
                              readers: readers.map((a) =>
                                needs.includes(a)
                                  ? {
                                      ...a,
                                      assigned: [
                                        ...new Set([...a.assigned, model.key]),
                                      ],
                                    }
                                  : a,
                              ),
                            });
                            enter(2);
                          }}
                        >
                          Asignar refuerzo
                        </button>
                      )}
                    </div>
                  );
                })}
                <h2>Historial de lecturas</h2>
                {!r.results.length && (
                  <button onClick={() => enter(0)}>
                    Iniciar mi primera lectura
                  </button>
                )}
                {r.results.map((a, i) => (
                  <div key={i} className="stat">
                    <strong>
                      {dayLabel(a.completedAt)} · {titleOf(a.key)}
                    </strong>
                    {a.answers && (
                      <p>
                        {a.answers.question} · {a.answers.first}{" "}
                        {a.answers.retry && "→ " + a.answers.retry} · Respuesta
                        esperada: {a.answers.expected}
                      </p>
                    )}
                    {a.quote && <blockquote>{a.quote}</blockquote>}
                    {a.note}
                  </div>
                ))}
              </section>
            </>
          )}
          {tab === 4 && (
            <>
              <section className="sheet">
                <h1>Observación pedagógica</h1>
                <p>
                  {r.alias} · {stages[r.level].name}. Lee los dos textos en
                  momentos distintos y compara el apoyo necesario.
                </p>
                <div className="tools">
                  {(["a", "b"] as const).map((k) => (
                    <button
                      aria-pressed={form === k}
                      key={k}
                      onClick={() => show(k)}
                    >
                      {k === "a" ? "Primera lectura" : "Seguimiento"}
                    </button>
                  ))}
                </div>
                <h2>{probe.title}</h2>
                {probe.passage.map((s) => (
                  <p key={s}>{s}</p>
                ))}
                {Object.entries(pilotSkills).map(([k, label]) => {
                  const task = probe.tasks[k as PilotSkill],
                    key = r.level + "-" + k;
                  return (
                    <div key={k} className="stat">
                      <h3>{label}</h3>
                      <p>{task.prompt}</p>
                      <details>
                        <summary>Pista y criterio de observación</summary>
                        {task.cue} {task.evidence}
                      </details>
                      <select
                        aria-label={label}
                        value={r.marks[key + form] ?? support[0]}
                        onChange={(e) =>
                          patch({
                            marks: { ...r.marks, [key + form]: e.target.value },
                          })
                        }
                      >
                        {support.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      <small>
                        Primera: {r.marks[key + "a"] ?? "—"} · Seguimiento:{" "}
                        {r.marks[key + "b"] ?? "—"}
                      </small>
                    </div>
                  );
                })}
              </section>
              <section className="sheet">
                <h2>Comparar criterios entre docentes</h2>
                <Calibration />
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
