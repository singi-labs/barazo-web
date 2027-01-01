/**
 * HandleCombobox - login handle input with account suggestions.
 * The server-rendered markup is a plain named text input that works without
 * JavaScript; suggestions are layered on once the client hydrates.
 * WAI-ARIA 1.2 combobox (list autocomplete, aria-activedescendant).
 */

'use client'

import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { useActorTypeahead } from '@/hooks/use-actor-typeahead'
import { ActorSuggestionList } from '@/components/actor-suggestion-list'
import type { ActorSuggestion } from '@/lib/api/types'

interface HandleComboboxProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'role' | 'type'
> {
  value: string
  onValueChange: (value: string) => void
}

export function HandleCombobox({
  value,
  onValueChange,
  className,
  onKeyDown,
  onFocus,
  onBlur,
  ...inputProps
}: HandleComboboxProps) {
  const baseId = useId()
  const listboxId = `${baseId}-listbox`
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [picked, setPicked] = useState(false)
  const [composing, setComposing] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const { actors } = useActorTypeahead(value, focused && !picked && !inputProps.disabled)
  const open = focused && !dismissed && !picked && actors.length > 0
  const active = open && activeIndex >= 0 && activeIndex < actors.length ? activeIndex : -1

  const select = (actor: ActorSuggestion) => {
    onValueChange(actor.handle)
    setPicked(true)
    setActiveIndex(-1)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e)
    // keyCode 229: Safari fires compositionend before the committing Enter.
    if (composing || e.nativeEvent.isComposing || e.keyCode === 229) return
    switch (e.key) {
      case 'ArrowDown':
        if (!open) return
        e.preventDefault()
        setActiveIndex(active + 1 >= actors.length ? 0 : active + 1)
        break
      case 'ArrowUp':
        if (!open) return
        e.preventDefault()
        setActiveIndex(active <= 0 ? actors.length - 1 : active - 1)
        break
      case 'Enter': {
        const actor = active >= 0 ? actors[active] : undefined
        if (actor) {
          e.preventDefault()
          select(actor)
        }
        break
      }
      case 'Escape':
        if (open) {
          e.preventDefault()
          setDismissed(true)
          setActiveIndex(-1)
        }
        break
    }
  }

  return (
    <div className="relative">
      <input
        {...inputProps}
        type="text"
        role="combobox"
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value)
          setDismissed(false)
          setPicked(false)
          setActiveIndex(-1)
        }}
        onKeyDown={handleKeyDown}
        onFocus={(e) => {
          setFocused(true)
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          setActiveIndex(-1)
          onBlur?.(e)
        }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={active >= 0 ? `${baseId}-option-${active}` : undefined}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={cn(
          'block w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
      />
      {open && (
        <ActorSuggestionList
          id={listboxId}
          baseId={baseId}
          actors={actors}
          activeIndex={active}
          onSelect={select}
          onHover={setActiveIndex}
        />
      )}
      <div role="status" aria-live="polite" className="sr-only">
        {open ? `${actors.length} suggestion${actors.length === 1 ? '' : 's'} available` : ''}
      </div>
    </div>
  )
}
