import { stagger } from '../lib/motion'
import BrandMark from './BrandMark'

/** The product name. Change it here and every lockup follows. */
export const WORD = 'KOMOREBI'

/** With the registered mark, for page titles and screen readers. */
export const BRAND = `${WORD}\u00ae`

/**
 * Two sizes of the same lockup, so the hero on the login panel and the small
 * inline mark can't drift apart. `sm` is the default; `hero` is the big
 * wordmark on the brand half of the sign-in screen.
 *
 * `reg` is sized in `em` so the registered mark tracks whatever the wordmark
 * resolves to — the hero is fluid, so a fixed px value would drift.
 */
const SIZES = {
  sm: {
    root: 'gap-3.5',
    mark: 'size-14',
    glyph: 'size-7',
    word: 'text-xl tracking-[-0.01em]',
    reg: 'text-[0.44em]',
    step: 50,
  },
  hero: {
    root: 'gap-5 max-md:gap-3.5',
    mark: 'size-16 max-md:size-14 lg:size-20',
    glyph: 'size-8 max-md:size-7 lg:size-10',
    word: 'text-hero tracking-[-0.03em]',
    reg: 'text-[0.3em]',
    step: 70,
  },
}

/**
 * Animated lockup.
 *
 * On mount the mark springs in and a ring pulses outward twice. After that two
 * dots keep orbiting at different radii and speeds (counter-rotating), and a
 * soft halo breathes behind the mark, so the logo stays alive rather than
 * animating once and going static.
 *
 * The looping parts animate `rotate` and `opacity` only, and carry `gpu-layer`
 * so they sit on their own compositor layers. That's what makes a permanent
 * animation affordable next to a frosted surface: the compositor moves them
 * without repainting, so the backdrop blur is never re-rasterised. Scaling or
 * blurring these would undo that.
 *
 * `wordClassName` is where the colour goes, so the hero can take
 * `text-wordmark` on the brand panel while the sidebar lockup inherits `ink`.
 */
export default function BrandLogo({ size = 'sm', wordClassName = '' }) {
  const s = SIZES[size] ?? SIZES.sm

  return (
    <span className={`flex items-center ${s.root}`}>
      <span
        className={`relative grid shrink-0 place-items-center ${s.mark}`}
        aria-hidden="true"
      >
        {/* Breathing halo. Opacity only, so the blur rasterises once. */}
        <span className="animate-breathe gpu-layer bg-accent absolute inset-1 rounded-full blur-md" />

        {/* Orbit paths. */}
        <span className="border-accent/25 absolute inset-0 rounded-full border" />
        <span className="border-accent/15 absolute inset-[18%] rounded-full border" />

        {/* Entrance flourish — fires once, then gets out of the way. */}
        <span className="animate-ring-pulse border-accent/60 absolute inset-0 rounded-full border" />

        {/* Outer dot, slow clockwise. */}
        <span className="animate-orbit-slow gpu-layer absolute inset-0">
          <span className="bg-accent-2 absolute top-0 left-1/2 size-1.5 -translate-x-1/2 rounded-full" />
        </span>

        {/* Inner dot, faster and counter-rotating. */}
        <span className="animate-orbit-fast gpu-layer absolute inset-[18%]">
          <span className="bg-accent absolute top-0 left-1/2 size-1 -translate-x-1/2 rounded-full" />
        </span>

        <BrandMark className={`animate-logo-in ${s.glyph}`} />
      </span>

      <span className={`font-head font-bold ${s.word} ${wordClassName}`}>
        {/* Letters are split for the stagger, so expose the name once to
            assistive tech and hide the individual glyphs. */}
        <span className="sr-only">{BRAND}</span>
        {WORD.split('').map((char, i) => (
          <span
            key={`${char}-${i}`}
            aria-hidden="true"
            className="animate-rise-sm inline-block"
            style={stagger(i, { step: s.step, base: 240 })}
          >
            {char}
          </span>
        ))}

        {/* Kept out of the stagger and raised manually. `align-super` would
            inherit the wordmark's line-height and stretch the lockup. */}
        <span
          aria-hidden="true"
          className={`animate-fade relative inline-block align-top ${s.reg}`}
          style={stagger(WORD.length, { step: s.step, base: 240 })}
        >
          &reg;
        </span>
      </span>
    </span>
  )
}
