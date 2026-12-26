export default function EmptyState({ children = 'Nothing matches that search.' }) {
  return <p className="animate-fade py-6 text-center text-sm text-muted">{children}</p>
}
