"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2, Type } from "lucide-react";
import { ReadingEvidence, type ReadingReview } from "./reading-evidence";
import styles from "./lector.module.css";

export function ReadingTools({
  text,
  review,
}: {
  text: string;
  review?: ReadingReview;
}) {
  const [large, setLarge] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [failure, setFailure] = useState(false);
  const voice = useRef<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const update = () => {
      voice.current =
        synth
          .getVoices()
          .find((v) => v.localService && /^es(?:[-_]|$)/i.test(v.lang)) ?? null;
      setCanSpeak(voice.current !== null);
    };
    const stop = () => {
      synth.cancel();
      setSpeaking(false);
    };
    const onHidden = () => {
      if (document.hidden) stop();
    };
    update();
    synth.addEventListener("voiceschanged", update);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      synth.removeEventListener("voiceschanged", update);
      document.removeEventListener("visibilitychange", onHidden);
      synth.cancel();
    };
  }, []);
  function read() {
    if (!voice.current || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    setFailure(false);
    const sentence = new SpeechSynthesisUtterance(text);
    sentence.voice = voice.current;
    sentence.lang = voice.current.lang;
    sentence.rate = 0.92;
    sentence.onend = () => setSpeaking(false);
    sentence.onerror = (event) => {
      setSpeaking(false);
      if (event.error !== "interrupted" && event.error !== "canceled")
        setFailure(true);
    };
    setSpeaking(true);
    window.speechSynthesis.speak(sentence);
  }
  return (
    <>
      <div className={styles.tools}>
        <button
          type="button"
          aria-pressed={large}
          onClick={() => setLarge(!large)}
        >
          <Type aria-hidden="true" />
          Letra grande
        </button>
        {canSpeak && (
          <button type="button" onClick={read}>
            <Volume2 aria-hidden="true" />
            {speaking ? "Detener la lectura" : "Escuchar en este dispositivo"}
          </button>
        )}
      </div>
      {failure && (
        <p role="status">
          La voz del dispositivo no está disponible ahora. Puedes leer el texto
          a tu ritmo.
        </p>
      )}
      {review ? (
        <ReadingEvidence text={text} large={large} review={review} />
      ) : (
        <p className={large ? styles.large : styles.passage}>{text}</p>
      )}
    </>
  );
}
