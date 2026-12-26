import { useState } from 'react'
import { stagger } from '../lib/motion'
import Badge from './Badge'

/**
 * Collapsible hierarchy.
 *
 * Nodes are `{ id, label, meta, Icon, tone, badge, children }`. The tree is
 * generic because the same component renders two different hierarchies: the
 * system view (organization → company → department → function) and the
 * business-structure view (organization → segment → vertical).
 *
 * Depth is capped by the data rather than the component, and branches start
 * open to the depth given by `defaultOpenDepth`.
 */
export default function StructureTree({ nodes, defaultOpenDepth = 1, emptyMessage }) {
  if (!nodes || nodes.length === 0) {
    return <p className="animate-fade py-6 text-center text-sm text-muted">{emptyMessage}</p>
  }

  return (
    <ul className="m-0 list-none p-0">
      {nodes.map((node, i) => (
        <TreeNode key={node.id} node={node} depth={0} index={i} openDepth={defaultOpenDepth} />
      ))}
    </ul>
  )
}

function TreeNode({ node, depth, index, openDepth }) {
  const [open, setOpen] = useState(depth < openDepth)
  const children = node.children ?? []
  const hasChildren = children.length > 0

  const { Icon } = node

  return (
    <li
      style={stagger(index, { step: 35, base: 220 })}
      className={`animate-slide-in ${depth > 0 ? 'ml-4 border-l border-line pl-3.5' : ''}`}
    >
      <div className="group flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition-colors duration-fast hover:bg-sheen">
        {hasChildren ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="grid size-5 shrink-0 place-items-center rounded-sm text-muted transition-[background-color,color] duration-fast hover:bg-ink-faint hover:text-ink"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`size-3 transition-transform duration-fast ease-swift ${
                open ? 'rotate-90' : ''
              }`}
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
            <span className="sr-only">{open ? 'Collapse' : 'Expand'}</span>
          </button>
        ) : (
          <span className="size-5 shrink-0" aria-hidden="true" />
        )}

        {Icon && (
          <span className="grid size-6.5 shrink-0 place-items-center rounded-xs bg-accent-faint text-accent transition-transform duration-fast ease-spring group-hover:scale-110">
            <Icon className="size-3.5" />
          </span>
        )}

        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold">{node.label}</span>
          {node.meta && <span className="block truncate text-xs text-muted">{node.meta}</span>}
        </span>

        {node.badge && (
          <Badge tone={node.tone ?? 'neutral'} className="shrink-0">
            {node.badge}
          </Badge>
        )}
      </div>

      {hasChildren && open && (
        <ul className="m-0 list-none p-0">
          {children.map((child, i) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              index={i}
              openDepth={openDepth}
            />
          ))}
        </ul>
      )}
    </li>
  )
}
