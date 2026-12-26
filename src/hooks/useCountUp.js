import { useEffect, useMemo, useRef } from "react";
import { prefersReducedMotion } from "../lib/motion";

/**
 * Splits a display string into an animatable number plus its surrounding
 * characters, so "1,248", "92%" and "4.2m" all count up while keeping their
 * grouping, decimals and units. Returns null for anything non-numeric.
 */
function parse(value) {
  const match = String(value).match(/^([^\d-]*)(-?[\d,]*\.?\d+)(.*)$/);
  if (!match) return null;

  const [, prefix, raw, suffix] = match;
  const target = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(target)) return null;

  return {
    prefix,
    suffix,
    target,
    grouped: raw.includes(","),
    decimals: raw.split(".")[1]?.length ?? 0,
  };
}

function format(n, { prefix, suffix, grouped, decimals }) {
  const body = grouped
    ? n.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : n.toFixed(decimals);

  return `${prefix}${body}${suffix}`;
}

const easeOut = (t) => 1 - (1 - t) ** 3;

// A counting number doesn't need 60fps, and every write repaints a frosted
// card. ~30fps is indistinguishable and halves the work.
const MIN_FRAME_MS = 1000 / 30;

/**
 * Counts a numeric display string up from zero.
 *
 * Returns a ref to attach to the element holding the number. The animation
 * writes `textContent` directly rather than going through state: four tiles
 * each calling setState per frame re-rendered React and repainted four
 * backdrop-filtered cards every frame, which pinned frame times at ~50ms.
 *
 * Render the final value as the element's children so it's correct before the
 * effect runs (and when the value isn't numeric); the effect then takes over.
 *
 * @param value   e.g. "1,248" | "92%" | "4.2m"
 * @param options delay before starting, and total duration, both in ms
 */
export function useCountUp(value, { delay = 0, duration = 900 } = {}) {
  const ref = useRef(null);
  const parsed = useMemo(() => parse(value), [value]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (!parsed || prefersReducedMotion()) {
      node.textContent = value;
      return;
    }

    node.textContent = format(0, parsed);

    let frame = 0;
    let start = 0;
    let lastPaint = 0;
    let lastText = node.textContent;

    const tick = (now) => {
      if (!start) start = now;
      const progress = Math.min((now - start) / duration, 1);

      if (progress === 1 || now - lastPaint >= MIN_FRAME_MS) {
        lastPaint = now;
        const next = format(parsed.target * easeOut(progress), parsed);

        // Skip identical writes. Small integers ("7", "12") repeat for many
        // consecutive frames, and each write would repaint the card for nothing.
        if (next !== lastText) {
          node.textContent = next;
          lastText = next;
        }
      }

      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    const timer = setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, delay);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [parsed, value, delay, duration]);

  return ref;
}
