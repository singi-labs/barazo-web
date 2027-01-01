/**
 * Login page: the handle field stays a plain named input (no-JS baseline).
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import LoginPage from './page'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ login: vi.fn(), isAuthenticated: false, isLoading: false }),
}))

describe('LoginPage', () => {
  it('renders the handle field as a labelled combobox input named "handle"', async () => {
    render(<LoginPage />)
    const input = await screen.findByRole('combobox', { name: 'Handle' })
    expect(input).toHaveAttribute('name', 'handle')
    expect(input).toHaveAttribute('type', 'text')
    expect(input).toBeRequired()
    expect(input).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
  })
})
