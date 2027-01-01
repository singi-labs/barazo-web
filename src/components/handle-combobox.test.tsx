/**
 * Tests for HandleCombobox: login handle input with account suggestions.
 * Progressive enhancement: the plain named input works without JavaScript.
 */

import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToStaticMarkup } from 'react-dom/server'
import { http, HttpResponse } from 'msw'
import { axe } from 'vitest-axe'
import { server } from '@/mocks/server'
import { HandleCombobox } from './handle-combobox'

const actors = [
  {
    did: 'did:plc:alice',
    handle: 'alice.bsky.social',
    displayName: 'Alice Example',
    avatar: 'https://cdn.bsky.app/img/avatar/plain/did:plc:alice/x@jpeg',
  },
  { did: 'did:plc:alex', handle: 'alex.example.com' },
]

function mockActors(body: { actors: unknown[] } = { actors }) {
  server.use(http.get('/api/actors/typeahead', () => HttpResponse.json(body)))
}

function Harness({ onSubmit = vi.fn() }: { onSubmit?: () => void }) {
  const [value, setValue] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <label htmlFor="handle">Handle</label>
      <HandleCombobox id="handle" name="handle" value={value} onValueChange={setValue} />
      <button type="submit">Continue</button>
    </form>
  )
}

describe('HandleCombobox', () => {
  it('server-renders a plain named text input inside the form', () => {
    const html = renderToStaticMarkup(
      <form action="/login" method="post">
        <HandleCombobox id="handle" name="handle" value="" onValueChange={() => {}} required />
      </form>
    )
    expect(html).toContain('<form action="/login" method="post">')
    expect(html).toMatch(/<input[^>]*id="handle"/)
    expect(html).toMatch(/<input[^>]*name="handle"/)
    expect(html).toMatch(/<input[^>]*type="text"/)
    expect(html).not.toMatch(/<input[^>]*\sdisabled[=\s>]/)
    expect(html).toContain('aria-expanded="false"')
  })

  it('renders a collapsed combobox', () => {
    render(<Harness />)
    const input = screen.getByRole('combobox', { name: 'Handle' })
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(input).toHaveAttribute('aria-autocomplete', 'list')
    expect(input).toHaveAttribute('name', 'handle')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('shows options with display name and handle, and announces the count', async () => {
    mockActors()
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'al')
    const options = await screen.findAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options[0]).toHaveTextContent('Alice Example')
    expect(options[0]).toHaveTextContent('@alice.bsky.social')
    expect(options[1]).toHaveTextContent('@alex.example.com')
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-controls',
      screen.getByRole('listbox').id
    )
    expect(screen.getByRole('status')).toHaveTextContent('2 suggestions available')
  })

  it('navigates with arrow keys and selects the handle with Enter without submitting', async () => {
    mockActors()
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    const options = screen.getAllByRole('option')
    expect(input).toHaveAttribute('aria-activedescendant', options[0]!.id)
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowDown}{ArrowUp}{ArrowDown}')
    expect(input).toHaveAttribute('aria-activedescendant', options[1]!.id)
    await user.keyboard('{Enter}')
    expect(input).toHaveValue('alex.example.com')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })

  it('submits the form on Enter when no option is highlighted', async () => {
    mockActors()
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)
    await user.type(screen.getByRole('combobox'), 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('combobox')).toHaveValue('al')
  })

  it('submits on Enter when the list is closed', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)
    await user.type(screen.getByRole('combobox'), 'x{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('selects an option on click, filling the handle not the DID', async () => {
    mockActors()
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'al')
    await user.click((await screen.findAllByRole('option'))[0]!)
    expect(screen.getByRole('combobox')).toHaveValue('alice.bsky.social')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveFocus()
  })

  it('closes on Escape and reopens when typing again', async () => {
    mockActors()
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'al')
    await screen.findByRole('listbox')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-expanded', 'false')
    await user.type(input, 'i')
    await screen.findByRole('listbox')
  })

  it('shows no list when the request fails', async () => {
    server.use(
      http.get('/api/actors/typeahead', () => HttpResponse.json({ error: 'x' }, { status: 503 }))
    )
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'al')
    await new Promise((r) => setTimeout(r, 400))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveValue('al')
  })

  it('shows no list for an empty result', async () => {
    mockActors({ actors: [] })
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'zz')
    await new Promise((r) => setTimeout(r, 400))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('ignores keys during IME composition', async () => {
    mockActors()
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    fireEvent.compositionStart(input)
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(input).toHaveValue('al')
    fireEvent.compositionEnd(input)
  })

  it('ignores Enter with keyCode 229 (Safari IME commit)', async () => {
    mockActors()
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    expect(input).toHaveValue('al')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('keeps the list while typing and resets the highlight so Enter cannot pick a stale option', async () => {
    mockActors()
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    await user.keyboard('i')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(input).not.toHaveAttribute('aria-activedescendant')
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(input).toHaveValue('ali')
  })

  it('scrolls the active option into view', async () => {
    mockActors()
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('marks the active option with a ring, not only a background', async () => {
    mockActors()
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'al')
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    expect(screen.getAllByRole('option')[0]).toHaveClass('ring-2', 'ring-ring')
  })

  it('has no axe violations with the list open', async () => {
    mockActors()
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    await user.type(screen.getByRole('combobox'), 'al')
    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument())
    expect(await axe(container)).toHaveNoViolations()
  })
})
