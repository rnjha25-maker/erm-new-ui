import { stagger } from '../lib/motion'

export default function PageHeading({ title, children }) {
  return (
    <>
      <h1 className="animate-rise-sm mb-1 text-3xl font-bold tracking-[-0.2px]">{title}</h1>
      <p className="animate-rise-sm mb-5.5 text-base text-muted" style={stagger(1, { step: 70 })}>
        {children}
      </p>
    </>
  )
}
