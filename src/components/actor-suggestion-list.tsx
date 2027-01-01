/**
 * Listbox of account suggestions for HandleCombobox.
 * Options keep DOM focus on the input (aria-activedescendant pattern).
 */

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import { User } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import type { ActorSuggestion } from '@/lib/api/types'

interface ActorSuggestionListProps {
  id: string
  baseId: string
  actors: ActorSuggestion[]
  activeIndex: number
  onSelect: (actor: ActorSuggestion) => void
  onHover: (index: number) => void
}

export function ActorSuggestionList({
  id,
  baseId,
  actors,
  activeIndex,
  onSelect,
  onHover,
}: ActorSuggestionListProps) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (activeIndex < 0) return
    const el = listRef.current?.children[activeIndex]
    if (el instanceof HTMLElement && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex])

  return (
    <div
      ref={listRef}
      id={id}
      role="listbox"
      aria-label="Account suggestions"
      className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-card py-1 shadow-md"
    >
      {actors.map((actor, index) => (
        // Keyboard operation lives on the input (aria-activedescendant pattern).
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events
        <div
          key={actor.did}
          id={`${baseId}-option-${index}`}
          role="option"
          tabIndex={-1}
          aria-selected={index === activeIndex}
          // Keep focus in the input; selection happens on click.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onSelect(actor)}
          onMouseMove={() => {
            if (index !== activeIndex) onHover(index)
          }}
          className={cn(
            'flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2',
            index === activeIndex && 'bg-accent text-accent-foreground ring-2 ring-inset ring-ring'
          )}
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
            {actor.avatar ? (
              <Image src={actor.avatar} alt="" fill sizes="32px" className="object-cover" />
            ) : (
              <User size={16} className="text-muted-foreground" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            {actor.displayName && (
              <span className="block truncate text-sm font-medium text-foreground">
                {actor.displayName}
              </span>
            )}
            <span className="block truncate text-sm text-muted-foreground">@{actor.handle}</span>
          </span>
        </div>
      ))}
    </div>
  )
}
