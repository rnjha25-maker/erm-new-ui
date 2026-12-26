import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Voice for the assistant, over the browser's built-in Web Speech API — no
 * backend, no keys.
 *
 * Two independent capabilities, each feature-detected so the UI can hide what
 * isn't available rather than render a dead button:
 *
 *   listen  SpeechRecognition (dictation). Chromium and Safari only; Firefox
 *           has no implementation, so `supported.listen` is false there.
 *   speak   speechSynthesis (reading answers aloud). Supported broadly.
 *
 * The hook owns the recognition/utterance objects in refs and tears them down
 * on unmount, so a dictation session or a half-read answer can't outlive the
 * component.
 *
 * @returns {{
 *   supported: { listen: boolean, speak: boolean },
 *   listening: boolean,
 *   speaking: boolean,
 *   startListening: (handlers?: { onInterim?: (t:string)=>void, onFinal?: (t:string)=>void }) => void,
 *   stopListening: () => void,
 *   speak: (text: string) => void,
 *   stopSpeaking: () => void,
 *   speakEnabled: boolean,
 *   setSpeakEnabled: (on: boolean) => void,
 * }}
 */

const SPEAK_PREF_KEY = "komorebi:assistant:speak";

/** The vendor-prefixed constructor, or null when the browser has none. */
function recognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function synthAvailable() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function readStoredSpeakPref() {
  try {
    return window.localStorage.getItem(SPEAK_PREF_KEY) === "true";
  } catch {
    return false;
  }
}

export function useVoice() {
  const Ctor = recognitionCtor();
  const supported = {
    listen: Boolean(Ctor),
    speak: synthAvailable(),
  };

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  // Whether new answers should be read aloud automatically. Persisted, but
  // only meaningful when synthesis exists.
  const [speakEnabled, setSpeakEnabledState] = useState(
    () => supported.speak && readStoredSpeakPref(),
  );

  const recognitionRef = useRef(null);
  const handlersRef = useRef({});

  /* --------------------------------------------------------- speech-to-text */

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // already stopped
      }
    }
    setListening(false);
  }, []);

  const startListening = useCallback(
    (lang = "en-US", handlers = {}) => {
      if (!Ctor) return;

      // One live recognition at a time. Abort any previous before starting.
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      const rec = new Ctor();
      // The BCP-47 code decides which language the recogniser transcribes in,
      // so a Hindi/German/French question is understood rather than mangled
      // into English phonetics.
      rec.lang = lang || document.documentElement.lang || "en-US";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      handlersRef.current = handlers;

      rec.onresult = (event) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i];
          if (chunk.isFinal) final += chunk[0].transcript;
          else interim += chunk[0].transcript;
        }
        if (interim) handlersRef.current.onInterim?.(interim);
        if (final) handlersRef.current.onFinal?.(final.trim());
      };

      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);

      recognitionRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        // start() throws if called while already running; treat as a no-op.
        setListening(false);
      }
    },
    [Ctor],
  );

  /* --------------------------------------------------------- text-to-speech */

  const stopSpeaking = useCallback(() => {
    if (!supported.speak) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported.speak]);

  const speak = useCallback(
    (text, lang = "en-US") => {
      if (!supported.speak || !text) return;

      // Cancel anything mid-flight so answers don't queue up and overlap.
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.lang = lang || document.documentElement.lang || "en-US";

      // Prefer a system voice for this language so the reading sounds native
      // rather than an English voice stumbling over foreign words. Falls back
      // to the browser default when none is installed.
      const base = utterance.lang.slice(0, 2).toLowerCase();
      const voices = window.speechSynthesis.getVoices?.() ?? [];
      const match = voices.find((v) => v.lang?.toLowerCase().startsWith(base));
      if (match) utterance.voice = match;

      utterance.rate = 1.03;
      utterance.pitch = 1;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [supported.speak],
  );

  const setSpeakEnabled = useCallback(
    (on) => {
      setSpeakEnabledState(on);
      try {
        window.localStorage.setItem(SPEAK_PREF_KEY, String(on));
      } catch {
        // best effort
      }
      // Turning it off should silence anything currently being read.
      if (!on) stopSpeaking();
    },
    [stopSpeaking],
  );

  /* ------------------------------------------------------------- teardown */

  useEffect(
    () => () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (synthAvailable()) window.speechSynthesis.cancel();
    },
    [],
  );

  return {
    supported,
    listening,
    speaking,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    speakEnabled,
    setSpeakEnabled,
  };
}
