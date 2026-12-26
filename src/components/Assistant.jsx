import { useEffect, useMemo, useRef, useState } from 'react'
import { useErm } from '../context/ErmContext'
import { useVoice } from '../hooks/useVoice'
import { resolve } from '../lib/assistant'
import { LANGS, codeForLabel, speechCode, t } from '../lib/i18n'
import { stagger } from '../lib/motion'
import Badge from './Badge'
import {
  AssistantIcon,
  CloseIcon,
  GlobeIcon,
  MicIcon,
  ResetIcon,
  SendIcon,
  SpeakerIcon,
  SpeakerOffIcon,
} from './icons'

const LANG_PREF_KEY = 'komorebi:assistant:lang'

/**
 * In-app assistant.
 *
 * A floating launcher that opens a chat panel. The user asks about their own
 * ERM journey — risks, approvals, indicators, treatments — and the resolver in
 * lib/assistant.js answers from the local db *through the scope-safe context
 * helpers*, so the assistant can never surface a record the signed-in role
 * couldn't open itself. Replies can carry result cards that deep-link via
 * `onNavigate`, and follow-up suggestion chips.
 *
 * No network, no LLM: deterministic intent matching, which is the right fit
 * for a demo that must behave the same every run.
 */
export default function Assistant({ onNavigate }) {
  const erm = useErm()
  const { session, rows, scoped, all, can, label } = erm

  const voice = useVoice()

  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [thinking, setThinking] = useState(false)
  const [langMenu, setLangMenu] = useState(false)

  // Language: a saved choice wins, else the user's §4.5 profile language, else
  // English. Persisted so it survives a reload.
  const [lang, setLang] = useState(() => {
    try {
      const saved = window.localStorage.getItem(LANG_PREF_KEY)
      if (saved && LANGS.some((l) => l.code === saved)) return saved
    } catch {
      // ignore
    }
    return codeForLabel(session?.user?.language)
  })

  const scrollRef = useRef(null)
  const inputRef = useRef(null)
  // Timers for the fake "thinking" delay and the word-by-word stream, cleared
  // on reset / unmount so a pending answer can't land after the user wipes the
  // conversation.
  const timers = useRef([])

  // The data surface handed to the resolver. Memoised on the pieces of context
  // that actually change, so a new session (sign-in as another role) rebuilds
  // it and the assistant answers as the new person.
  const ctx = useMemo(
    () => ({ session, lang, rows, scoped, all, can, label }),
    [session, lang, rows, scoped, all, can, label],
  )

  // Greet once per session when first opened. The greeting streams too, so
  // the assistant reads as "alive" from the first message.
  useEffect(() => {
    if (!open || messages.length > 0 || thinking) return
    stream(resolve('', ctx))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // A fresh session resets the conversation — the previous person's answers
  // must not linger for the next.
  useEffect(() => {
    clearTimers()
    setThinking(false)
    setMessages([])
  }, [session?.userId])

  // Drop every pending timer on unmount.
  useEffect(() => () => clearTimers(), [])

  function clearTimers() {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  function later(fn, ms) {
    const t = setTimeout(fn, ms)
    timers.current.push(t)
    return t
  }

  // Keep the newest message in view while it streams, and focus the field
  // when opening.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, thinking])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  // Escape closes the language menu first, then the panel.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (langMenu) setLangMenu(false)
      else setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, langMenu])

  /**
   * Reveal a bot reply the way a chat assistant does: a brief "thinking"
   * pause, then the answer typed out word by word, and only once the text has
   * finished do the result cards and suggestion chips appear. It's cosmetic —
   * the answer is already computed — but it's what makes the thing read as a
   * conversation rather than an instant lookup.
   */
  function stream(reply, replyLang = lang) {
    setThinking(true)

    const words = reply.answer.split(' ')
    // Longer answers think a touch longer, capped so it never drags.
    const thinkMs = Math.min(260 + words.length * 12, 650)

    later(() => {
      setThinking(false)
      // Start with an empty-text bot bubble; `streaming` hides cards/chips.
      // `replyLang` is passed explicitly so a language switch, whose stream is
      // scheduled before the new lang state has committed, still stamps the
      // message with the language it was actually generated in.
      setMessages((prev) => [
        ...prev,
        { from: 'bot', lang: replyLang, ...reply, shown: '', streaming: true },
      ])

      // Read the answer aloud when the user has voice replies on, in the
      // chosen language. Starts with the reveal so speech and text run
      // together rather than one trailing the other.
      if (voice.speakEnabled) voice.speak(reply.answer, speechCode(replyLang))

      words.forEach((_, i) => {
        later(
          () => {
            setMessages((prev) => {
              const next = [...prev]
              const last = next.length - 1
              if (next[last]?.from !== 'bot') return prev
              next[last] = {
                ...next[last],
                shown: words.slice(0, i + 1).join(' '),
                streaming: i < words.length - 1,
              }
              return next
            })
          },
          // ~22ms a word, so a one-line answer lands in well under a second.
          i * 22,
        )
      })
    }, thinkMs)
  }

  function ask(text) {
    const question = text.trim()
    if (!question || thinking) return

    // A new question silences the previous answer and any live dictation.
    voice.stopSpeaking()
    voice.stopListening()

    setMessages((prev) => [...prev, { from: 'user', answer: question }])
    setInput('')
    stream(resolve(question, ctx))
  }

  /**
   * Mic button. Dictates into the input live, and sends automatically once
   * the speech recogniser produces a final transcript — so a spoken question
   * flows straight through without a manual tap on send.
   */
  function toggleMic() {
    if (voice.listening) {
      voice.stopListening()
      return
    }
    voice.stopSpeaking()
    setInput('')
    voice.startListening(speechCode(lang), {
      onInterim: (text) => setInput(text),
      onFinal: (text) => ask(text),
    })
  }

  /** Switch language: persist, silence any speech, re-greet in the new tongue. */
  function changeLanguage(next) {
    setLang(next)
    setLangMenu(false)
    try {
      window.localStorage.setItem(LANG_PREF_KEY, next)
    } catch {
      // ignore
    }
    clearTimers()
    voice.stopSpeaking()
    voice.stopListening()
    setThinking(false)
    setMessages([])
    setInput('')
    later(() => stream(resolve('', { ...ctx, lang: next }), next), 60)
  }

  /** Wipe the conversation and start fresh with the greeting. */
  function reset() {
    clearTimers()
    voice.stopSpeaking()
    voice.stopListening()
    setThinking(false)
    setMessages([])
    setInput('')
    // Re-greet on the next tick so the cleared list paints first.
    later(() => stream(resolve('', ctx)), 60)
    inputRef.current?.focus()
  }

  function closePanel() {
    voice.stopSpeaking()
    voice.stopListening()
    setOpen(false)
  }

  function go(view) {
    if (!view) return
    onNavigate?.(view)
    closePanel()
  }

  return (
    <>
      {/* Launcher — fixed, bottom-right, above the content. */}
      <button
        type="button"
        onClick={() => (open ? closePanel() : setOpen(true))}
        aria-expanded={open}
        aria-label={open ? 'Close assistant' : 'Open assistant'}
        className="bg-brand fixed right-5 bottom-5 z-40 grid size-13 place-items-center rounded-full text-white shadow-cta transition-[scale,filter] duration-fast ease-spring hover:scale-105 hover:brightness-105 active:scale-95 max-md:right-4 max-md:bottom-4"
      >
        {open ? <CloseIcon className="size-5" /> : <AssistantIcon className="size-5.5" />}
      </button>

      {open && (
        <section
          aria-label="ERM assistant"
          className="floating animate-rise-sm fixed right-5 bottom-22 z-40 flex max-h-[min(32rem,calc(100dvh-7rem))] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-4xl max-md:right-4 max-md:bottom-20"
        >
          {/* Header */}
          <header className="bg-brand flex items-center gap-2.5 px-4 py-3 text-white">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/20">
              <AssistantIcon className="size-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-head block text-sm font-bold">{t(lang, 'title')}</span>
              <span className="block truncate text-2xs text-white/80">
                {t(lang, 'scopedTo', { scope: session.scope.label })}
              </span>
            </span>

            {/* Language picker — native labels, persisted. */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setLangMenu((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={langMenu}
                aria-label={t(lang, 'language')}
                title={t(lang, 'language')}
                className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-white/80 transition-colors duration-fast hover:bg-white/15 hover:text-white"
              >
                <GlobeIcon className="size-4" />
                <span className="font-head text-2xs font-bold uppercase">{lang}</span>
              </button>

              {langMenu && (
                <div
                  role="menu"
                  className="floating absolute right-0 z-50 mt-1.5 w-36 overflow-hidden rounded-xl p-1"
                >
                  {LANGS.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={l.code === lang}
                      onClick={() => changeLanguage(l.code)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors duration-fast ${
                        l.code === lang ? 'bg-accent-tint text-accent-strong' : 'text-ink hover:bg-sheen'
                      }`}
                    >
                      {l.native}
                      {l.code === lang && <span aria-hidden="true" className="text-accent">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Read-aloud toggle. Only shown where speech synthesis exists.
                A green dot marks it on; it pulses while actually speaking. */}
            {voice.supported.speak && (
              <button
                type="button"
                onClick={() => voice.setSpeakEnabled(!voice.speakEnabled)}
                aria-pressed={voice.speakEnabled}
                aria-label={voice.speakEnabled ? t(lang, 'speakOn') : t(lang, 'speakOff')}
                title={voice.speakEnabled ? t(lang, 'speakOn') : t(lang, 'speakOff')}
                className={`relative grid size-7 shrink-0 place-items-center rounded-lg transition-colors duration-fast hover:bg-white/15 ${
                  voice.speakEnabled ? 'text-white' : 'text-white/60'
                }`}
              >
                {voice.speakEnabled ? (
                  <SpeakerIcon className={`size-4 ${voice.speaking ? 'animate-pulse' : ''}`} />
                ) : (
                  <SpeakerOffIcon className="size-4" />
                )}
              </button>
            )}

            {/* Reset — wipe the conversation and start over. Hidden until
                there's more than the opening greeting to clear. */}
            {messages.length > 1 && (
              <button
                type="button"
                onClick={reset}
                aria-label={t(lang, 'reset')}
                title={t(lang, 'reset')}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-white/80 transition-colors duration-fast hover:bg-white/15 hover:text-white"
              >
                <ResetIcon className="size-4" />
              </button>
            )}

            <button
              type="button"
              onClick={closePanel}
              aria-label={t(lang, 'close')}
              className="grid size-7 shrink-0 place-items-center rounded-lg text-white/80 transition-colors duration-fast hover:bg-white/15 hover:text-white"
            >
              <CloseIcon className="size-4" />
            </button>
          </header>

          {/* Message list */}
          <div ref={scrollRef} className="scrollbar flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
            {messages.map((m, i) =>
              m.from === 'user' ? (
                <p
                  key={i}
                  className="bg-accent-tint text-accent-strong ml-auto max-w-[85%] rounded-2xl rounded-br-sm px-3 py-2 text-sm"
                >
                  {m.answer}
                </p>
              ) : (
                <BotMessage key={i} message={m} onGo={go} onAsk={ask} />
              ),
            )}

            {thinking && <ThinkingBubble />}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              ask(input)
            }}
            className="flex items-center gap-2 border-t border-line px-3 py-3"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={thinking}
              placeholder={
                voice.listening
                  ? t(lang, 'listening')
                  : thinking
                    ? t(lang, 'thinking')
                    : t(lang, 'placeholder')
              }
              aria-label={t(lang, 'placeholder')}
              className="min-w-0 flex-1 rounded-xl border-[1.5px] border-line-strong bg-field px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            />

            {/* Mic — dictate a question. Only where SpeechRecognition exists
                (Chromium, Safari); hidden in Firefox rather than shown broken.
                Turns warn-red and pulses while actively listening. */}
            {voice.supported.listen && (
              <button
                type="button"
                onClick={toggleMic}
                disabled={thinking}
                aria-pressed={voice.listening}
                aria-label={voice.listening ? t(lang, 'micOn') : t(lang, 'micOff')}
                title={voice.listening ? t(lang, 'micOn') : t(lang, 'micOff')}
                className={`grid size-9 shrink-0 place-items-center rounded-xl border-[1.5px] transition-[scale,background-color,color] duration-fast ease-spring active:scale-95 disabled:opacity-40 ${
                  voice.listening
                    ? 'border-warn bg-warn-soft text-warn animate-pulse'
                    : 'border-line-strong bg-field text-muted hover:border-accent/40 hover:text-accent'
                }`}
              >
                <MicIcon className="size-4" />
              </button>
            )}

            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label={t(lang, 'send')}
              className="bg-brand grid size-9 shrink-0 place-items-center rounded-xl text-white transition-[scale,filter] duration-fast ease-spring hover:brightness-105 active:scale-95 disabled:opacity-40"
            >
              <SendIcon className="size-4" />
            </button>
          </form>
        </section>
      )}
    </>
  )
}

/* ---------------------------------------------------------------- bot message */

function BotMessage({ message, onGo, onAsk }) {
  // While streaming, show only the words revealed so far, with a blinking
  // caret. Cards and chips wait until the sentence has fully landed, so the
  // answer reads as if it's being composed.
  const streaming = message.streaming
  const text = streaming ? message.shown : message.answer

  return (
    <div className="max-w-[92%] space-y-2">
      <p className="rounded-2xl rounded-bl-sm bg-sheen px-3 py-2 text-sm text-ink">
        {text}
        {streaming && (
          <span aria-hidden="true" className="ml-0.5 inline-block animate-pulse text-accent">
            ▍
          </span>
        )}
      </p>

      {/* Result cards — each deep-links to the screen it came from. */}
      {!streaming && message.items?.length > 0 && (
        <ul className="m-0 list-none space-y-1.5 p-0">
          {message.items.map((item, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onGo(item.view)}
                style={stagger(i, { step: 40, base: 40 })}
                className="animate-rise-sm group flex w-full items-center gap-2 rounded-xl border border-line px-2.5 py-2 text-left transition-colors duration-fast hover:border-accent/40 hover:bg-sheen"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">{item.title}</span>
                  <span className="block truncate text-2xs text-muted">{item.meta}</span>
                </span>
                {item.tone && <Badge tone={item.tone}>{badgeWord(item.tone)}</Badge>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* "Take me there" when the whole answer points at one screen. */}
      {!streaming && message.navigateTo && !message.items?.length && (
        <button
          type="button"
          onClick={() => onGo(message.navigateTo)}
          className="font-head text-accent text-2xs font-semibold underline decoration-line-strong underline-offset-2 hover:decoration-accent"
        >
          {t(message.lang ?? 'en', 'takeMeThere')}
        </button>
      )}

      {/* Follow-up suggestion chips. */}
      {!streaming && message.suggestions?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {message.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onAsk(s)}
              className="font-head rounded-full border border-line-strong px-2.5 py-1 text-2xs font-semibold text-muted transition-colors duration-fast hover:border-accent/40 hover:bg-accent-faint hover:text-accent"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** The "assistant is typing" indicator — three staggered bouncing dots. */
function ThinkingBubble() {
  return (
    <div className="flex max-w-[92%] items-center gap-1 rounded-2xl rounded-bl-sm bg-sheen px-3 py-2.5">
      <span className="sr-only">Assistant is thinking</span>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden="true"
          className="size-1.5 animate-bounce rounded-full bg-muted"
          style={{ animationDelay: `${i * 150}ms`, animationDuration: '900ms' }}
        />
      ))}
    </div>
  )
}

/** A short word for a result card's tone badge. */
function badgeWord(tone) {
  return (
    { warn: 'High', secondary: 'Watch', info: 'Open', accent: 'OK', neutral: '—' }[tone] ?? ''
  )
}
