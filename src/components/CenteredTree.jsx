import { useState } from 'react'
import { stagger } from '../lib/motion'
import Badge from './Badge'

/**
 * Centred top-down tree — the org-chart orientation.
 *
 * Takes the same nodes as StructureTree (`{ id, label, meta, Icon, badge,
 * tone, children }`), so the two are interchangeable and a panel can offer
 * both without duplicating its data.
 *
 * Connector lines come from the `hier-*` classes in index.css. Those rely on
 * `:first-child` / `:last-child`, so a node's own subtree has to live *inside*
 * its `<li>` rather than beside it — hence the recursion shape below.
 *
 * Width grows with the number of leaves, not depth, so branches past
 * `defaultOpenDepth` start collapsed and the whole thing scrolls sideways.
 * Expanding every department of every company is legitimately wide; that's a
 * scroll, not a layout bug.
 */
export default function CenteredTree({ nodes, defaultOpenDepth = 1, emptyMessage }) {
  // Collapse anything deeper than the opening depth. Seeded once, so later
  // data edits don't yank branches shut while someone is reading them.
  const [collapsed, setCollapsed] = useState(() => {
    const ids = new Set()

    const seed = (items, depth) => {
      for (const node of items) {
        if (depth >= defaultOpenDepth && node.children?.length) ids.add(node.id)
        seed(node.children ?? [], depth + 1)
      }
    }

    seed(nodes ?? [], 0)
    return ids
  })

  function toggle(id) {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (!nodes || nodes.length === 0) {
    return <p className="animate-fade py-6 text-center text-sm text-muted">{emptyMessage}</p>
  }

  return (
    <div className="overflow-x-auto pt-1 pb-2 max-md:scrollbar">
      {/* Roots sit side by side with no rail above them — there's no single
          parent to hang one from. */}
      <div className="flex min-w-max items-start justify-center gap-10 px-4">
        {nodes.map((node, i) => (
          <Subtree
            key={node.id}
            node={node}
            depth={0}
            index={i}
            collapsed={collapsed}
            onToggle={toggle}
          />
        ))}
      </div>
    </div>
  )
}

function Subtree({ node, depth, index, collapsed, onToggle }) {
  const children = node.children ?? []
  const hasChildren = children.length > 0
  const isOpen = hasChildren && !collapsed.has(node.id)

  return (
    <div className="flex flex-col items-center">
      {/* `hier-stem` draws the drop from this card into the row below, so it
          only applies when children are actually showing. */}
      <div className={isOpen ? 'hier-stem flex flex-col items-center' : 'flex flex-col items-center'}>
        <NodeCard
          node={node}
          depth={depth}
          index={index}
          childCount={children.length}
          isOpen={isOpen}
          onToggle={hasChildren ? () => onToggle(node.id) : undefined}
        />
      </div>

      {isOpen && (
        <ul className="hier-row m-0 list-none p-0">
          {children.map((child, i) => (
            <li key={child.id} className="hier-branch px-2.5">
              <Subtree
                node={child}
                depth={depth + 1}
                index={i}
                collapsed={collapsed}
                onToggle={onToggle}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function NodeCard({ node, depth, index, childCount, isOpen, onToggle }) {
  const { Icon } = node

  const card = (
    <>
      {Icon && (
        <span
          className={`grid size-7 shrink-0 place-items-center rounded-xs transition-transform duration-fast ease-spring ${
            depth === 0 ? 'bg-accent-tint text-accent' : 'bg-accent-faint text-accent'
          } ${onToggle ? 'group-hover:scale-110' : ''}`}
        >
          <Icon className="size-3.5" />
        </span>
      )}

      <span className="min-w-0 flex-1 text-left">
        {/* Wraps rather than truncating. Node names here are real entity
            names — "Acme Retail India Ltd" clipped to "Acme Ret…" makes the
            chart unreadable, and a second line is cheaper than that. */}
        <span
          className={`block leading-snug font-semibold ${
            depth === 0 ? 'font-head text-base' : 'text-sm'
          }`}
        >
          {node.label}
        </span>

        {node.meta && (
          <span className="mt-0.5 block truncate text-2xs text-muted">{node.meta}</span>
        )}

        {/* Below the text, not beside it, so the badge never competes with
            the name for horizontal room. */}
        {node.badge && (
          <span className="mt-1.5 flex">
            <Badge tone={node.tone ?? 'neutral'}>{node.badge}</Badge>
          </span>
        )}
      </span>

      {/* Collapsed branches advertise what they're hiding, otherwise a leaf
          and a closed branch look identical. */}
      {onToggle && (
        <span className="flex shrink-0 items-center gap-1 self-start pt-0.5 text-muted">
          {!isOpen && (
            <span className="font-head text-2xs font-bold tabular-nums">{childCount}</span>
          )}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`size-3 transition-transform duration-fast ease-swift ${
              isOpen ? 'rotate-90' : ''
            }`}
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </span>
      )}
    </>
  )

  // One width at every level keeps the chart on a tidy grid; depth is carried
  // by colour instead of size.
  const shape = `flex w-58 items-start gap-2.5 rounded-2xl border px-3 py-2.5 ${
    depth === 0 ? 'border-accent/35 bg-accent-faint' : 'border-line-strong bg-sheen'
  }`

  if (!onToggle) {
    return (
      <div style={stagger(index, { step: 45, base: 200 + depth * 50 })} className={`animate-rise-sm ${shape}`}>
        {card}
      </div>
    )
  }

  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${node.label}`}
      onClick={onToggle}
      style={stagger(index, { step: 45, base: 200 + depth * 50 })}
      className={`group animate-rise-sm cursor-pointer transition-[border-color,background-color,translate,box-shadow] duration-fast ease-swift hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-glass active:translate-y-0 ${shape}`}
    >
      {card}
    </button>
  )
}
