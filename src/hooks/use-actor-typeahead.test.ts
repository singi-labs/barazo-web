/**
 * Tests for useActorTypeahead: debounce, abort, out-of-order handling, fail-open.
 */

import { describe, it, expect, vi } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { http, HttpResponse, delay } from 'msw'
import { server } from '@/mocks/server'
import { useActorTypeahead } from './use-actor-typeahead'

const alice = { did: 'did:plc:alice', handle: 'alice.bsky.social', displayName: 'Alice' }
const alex = { did: 'did:plc:alex', handle: 'alex.example.com' }

describe('useActorTypeahead', () => {
  it('returns no actors and makes no request for an empty query', async () => {
    const spy = vi.fn()
    server.use(
      http.get('/api/actors/typeahead', () => {
        spy()
        return HttpResponse.json({ actors: [alice] })
      })
    )
    const { result } = renderHook(() => useActorTypeahead('', true))
    await new Promise((r) => setTimeout(r, 300))
    expect(result.current.actors).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not search when disabled', async () => {
    const spy = vi.fn()
    server.use(
      http.get('/api/actors/typeahead', () => {
        spy()
        return HttpResponse.json({ actors: [alice] })
      })
    )
    renderHook(() => useActorTypeahead('al', false))
    await new Promise((r) => setTimeout(r, 300))
    expect(spy).not.toHaveBeenCalled()
  })

  it('debounces and returns actors', async () => {
    const spy = vi.fn()
    server.use(
      http.get('/api/actors/typeahead', ({ request }) => {
        spy(new URL(request.url).searchParams.get('q'))
        return HttpResponse.json({ actors: [alice, alex] })
      })
    )
    const { result, rerender } = renderHook(({ q }) => useActorTypeahead(q, true), {
      initialProps: { q: 'a' },
    })
    rerender({ q: 'al' })
    rerender({ q: 'ali' })
    await waitFor(() => expect(result.current.actors).toHaveLength(2))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('ali')
  })

  it('treats a failure as no suggestions', async () => {
    server.use(
      http.get('/api/actors/typeahead', () => HttpResponse.json({ error: 'x' }, { status: 500 }))
    )
    const { result } = renderHook(() => useActorTypeahead('al', true))
    await new Promise((r) => setTimeout(r, 400))
    expect(result.current.actors).toEqual([])
  })

  it('treats a malformed body as no suggestions', async () => {
    server.use(http.get('/api/actors/typeahead', () => HttpResponse.json({ nope: true })))
    const { result } = renderHook(() => useActorTypeahead('al', true))
    await new Promise((r) => setTimeout(r, 400))
    expect(result.current.actors).toEqual([])
  })

  it('ignores a stale slow response that arrives after a newer one', async () => {
    server.use(
      http.get('/api/actors/typeahead', async ({ request }) => {
        const q = new URL(request.url).searchParams.get('q')
        if (q === 'al') {
          await delay(500)
          return HttpResponse.json({ actors: [alice] })
        }
        return HttpResponse.json({ actors: [alex] })
      })
    )
    const { result, rerender } = renderHook(({ q }) => useActorTypeahead(q, true), {
      initialProps: { q: 'al' },
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250))
    })
    rerender({ q: 'ale' })
    await waitFor(() => expect(result.current.actors).toEqual([alex]))
    await act(async () => {
      await new Promise((r) => setTimeout(r, 600))
    })
    expect(result.current.actors).toEqual([alex])
  })

  it('clears suggestions when the query becomes empty', async () => {
    server.use(http.get('/api/actors/typeahead', () => HttpResponse.json({ actors: [alice] })))
    const { result, rerender } = renderHook(({ q }) => useActorTypeahead(q, true), {
      initialProps: { q: 'al' },
    })
    await waitFor(() => expect(result.current.actors).toHaveLength(1))
    rerender({ q: '' })
    await waitFor(() => expect(result.current.actors).toEqual([]))
  })

  it('keeps previous results while the next query is pending', async () => {
    server.use(
      http.get('/api/actors/typeahead', async ({ request }) => {
        const q = new URL(request.url).searchParams.get('q')
        if (q === 'ali') await delay(300)
        return HttpResponse.json({ actors: q === 'ali' ? [alex] : [alice] })
      })
    )
    const { result, rerender } = renderHook(({ q }) => useActorTypeahead(q, true), {
      initialProps: { q: 'al' },
    })
    await waitFor(() => expect(result.current.actors).toEqual([alice]))
    rerender({ q: 'ali' })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250))
    })
    expect(result.current.actors).toEqual([alice])
    await waitFor(() => expect(result.current.actors).toEqual([alex]))
  })
})
