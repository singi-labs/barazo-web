/**
 * Debounced account suggestions for the login handle field.
 * Calls only barazo-api. Any failure means "no suggestions" (fail open).
 */

'use client'

import { useEffect, useState } from 'react'
import { z } from 'zod'
import { searchActorsTypeahead } from '@/lib/api/client'
import type { ActorSuggestion } from '@/lib/api/types'

export const ACTOR_TYPEAHEAD_DEBOUNCE_MS = 180
export const ACTOR_TYPEAHEAD_MIN_CHARS = 2
const LIMIT = 8

const responseSchema = z.object({
  actors: z.array(
    z.object({
      did: z.string(),
      handle: z.string(),
      displayName: z.string().optional(),
      avatar: z.string().optional(),
    })
  ),
})

/** Strip a leading "@" so people can type "@alice". */
function normalizeQuery(raw: string): string {
  return raw.trim().replace(/^@/, '')
}

interface TypeaheadState {
  query: string
  actors: ActorSuggestion[]
}

export function useActorTypeahead(rawQuery: string, enabled: boolean) {
  const [state, setState] = useState<TypeaheadState>({ query: '', actors: [] })
  const query = normalizeQuery(rawQuery)
  const active = enabled && query.length >= ACTOR_TYPEAHEAD_MIN_CHARS && !query.startsWith('did:')

  // Drop stale results as soon as the hook goes inactive (adjust state during render).
  if (!active && state.actors.length > 0) {
    setState({ query: '', actors: [] })
  }

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      searchActorsTypeahead(query, { signal: controller.signal, limit: LIMIT })
        .then((body) => {
          if (controller.signal.aborted) return
          const parsed = responseSchema.safeParse(body)
          setState({ query, actors: parsed.success ? parsed.data.actors : [] })
        })
        .catch(() => {
          if (controller.signal.aborted) return
          setState({ query, actors: [] })
        })
    }, ACTOR_TYPEAHEAD_DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [active, query])

  // Keep the previous results while a request for the new query is pending.
  const actors = active ? state.actors : []
  return { actors }
}
