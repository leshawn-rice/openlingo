import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'

const { apiFetch, push } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  push: vi.fn(),
}))

vi.mock('@/lib/api', () => ({ apiFetch }))
vi.mock('next-intl', () => {
  const translate = (key: string) => key
  return { useTranslations: () => translate, useLocale: () => 'en' }
})
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('next/link', () => ({
  default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props} />
  ),
}))
vi.mock('@/components/settings/ProfileSection', () => ({
  ProfileSection: () => null,
}))
vi.mock('@/components/settings/MemoriesSection', () => ({
  MemoriesSection: () => null,
}))
vi.mock('@/components/settings/ConversationSection', () => ({
  ConversationSection: () => null,
}))
vi.mock('@/components/settings/VoiceSection', () => ({
  VoiceSection: () => null,
}))
vi.mock('@/components/settings/UsageLimitsSection', () => ({
  UsageLimitsSection: () => null,
}))
vi.mock('@/components/settings/AppearanceSection', () => ({
  AppearanceSection: () => null,
}))
vi.mock('@/components/settings/ReviewSection', () => ({
  ReviewSection: () => null,
}))
vi.mock('@/components/admin/AdminNav', () => ({ AdminNav: () => null }))
vi.mock('@/components/ui/page-loading', () => ({
  PageLoading: () => <div>loading</div>,
}))

import SettingsPage from '@/app/(app)/settings/account/page'
import AdminUsersPage from '@/app/(app)/admin/users/page'
import { useAuthStore, type User } from '@/store/auth'
import { useConfigStore } from '@/store/config'

const user: User = {
  id: 1,
  username: 'learner',
  displayName: 'Learner',
  role: 'user',
  conversation_max_duration: 900,
  conversation_inactivity_timeout: 60,
}
const listedUser = {
  id: 2,
  username: 'other',
  display_name: 'Other learner',
  email: null,
  role: 'user',
  native_language: 'en',
  is_active: true,
}

function response(detail: string, status: number) {
  return new Response(JSON.stringify({ detail }), { status })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

beforeEach(() => {
  apiFetch.mockReset()
  push.mockReset()
  useAuthStore.getState().startSession('original-token')
  useAuthStore.getState().setUser(user)
  useConfigStore.setState({ loaded: true })
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { assign: vi.fn(), search: '' },
  })
})
afterEach(cleanup)

function openSettingsDeletion() {
  fireEvent.click(screen.getByRole('button', { name: 'deleteAccount' }))
  return within(screen.getByRole('alertdialog'))
}

const rejections = [
  [409, 'conflict', 'failed'],
  [500, 'private provider error', 'failed'],
] as const

it('keeps the settings logout confirmation open and retryable after a network failure', async () => {
  const retry = deferred<Response>()
  apiFetch
    .mockRejectedValueOnce(new Error('offline'))
    .mockReturnValueOnce(retry.promise)
  render(<SettingsPage />)
  fireEvent.click(screen.getByRole('button', { name: 'logout' }))
  const dialog = within(screen.getByRole('alertdialog'))
  const confirm = dialog.getByRole('button', { name: 'logout' })
  fireEvent.click(confirm)
  expect(await dialog.findByRole('alert')).toHaveTextContent('errorMessage')
  expect(useAuthStore.getState().accessToken).toBe('original-token')
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
  expect(confirm).toHaveAttribute('aria-busy', 'true')
  expect(dialog.getByRole('button', { name: 'cancel' })).toBeDisabled()
  expect(dialog.queryByRole('alert')).not.toBeInTheDocument()
  expect(apiFetch).toHaveBeenCalledTimes(2)
  expect(push).not.toHaveBeenCalled()
  await act(async () => retry.resolve(new Response(null, { status: 204 })))
  expect(push).toHaveBeenCalledExactlyOnceWith('/login')
})

describe('settings account deletion', () => {
  it.each(rejections)(
    'preserves authentication and the modal after %s %s',
    async (status, detail, key) => {
      apiFetch.mockResolvedValueOnce(response(detail, status))
      render(<SettingsPage />)
      const dialog = openSettingsDeletion()
      fireEvent.click(
        dialog.getByRole('button', { name: 'deleteAccountConfirm' })
      )
      await waitFor(() =>
        expect(dialog.getByRole('alert')).toHaveTextContent(key)
      )
      expect(useAuthStore.getState().accessToken).toBe('original-token')
      expect(useAuthStore.getState().user).toEqual(user)
      expect(push).not.toHaveBeenCalled()
      expect(
        dialog.getByRole('button', { name: 'deleteAccountConfirm' })
      ).toBeEnabled()
    }
  )

  it('allows server-verified deletion and logs out only on success', async () => {
    const pending = deferred<Response>()
    apiFetch.mockReturnValueOnce(pending.promise)
    render(<SettingsPage />)
    const dialog = openSettingsDeletion()
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument()
    const confirm = dialog.getByRole('button', { name: 'deleteAccountConfirm' })
    fireEvent.click(confirm)
    fireEvent.click(confirm)
    expect(apiFetch).toHaveBeenCalledTimes(1)
    expect(confirm).toBeDisabled()
    expect(dialog.getByRole('button', { name: 'cancel' })).toBeDisabled()
    expect(useAuthStore.getState().accessToken).toBe('original-token')
    act(() => useAuthStore.getState().setTokens('rotated-token'))
    await act(async () => pending.resolve(new Response(null, { status: 204 })))
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(push).toHaveBeenCalledExactlyOnceWith('/login')
  })

  it('shows a safe error after transport or invalid JSON failures and permits retry', async () => {
    apiFetch
      .mockRejectedValueOnce(new Error('private network error'))
      .mockResolvedValueOnce(new Response('not JSON', { status: 503 }))
    render(<SettingsPage />)
    const dialog = openSettingsDeletion()
    const confirm = dialog.getByRole('button', { name: 'deleteAccountConfirm' })
    fireEvent.click(confirm)
    await waitFor(() =>
      expect(dialog.getByRole('alert')).toHaveTextContent('failed')
    )
    fireEvent.click(confirm)
    await waitFor(() => expect(confirm).toBeEnabled())
    expect(apiFetch).toHaveBeenCalledTimes(2)
    expect(dialog.getByRole('alert')).toHaveTextContent('failed')
    expect(useAuthStore.getState().accessToken).toBe('original-token')
  })

  it.each(['session', 'unmount'] as const)(
    'ignores a successful late deletion after %s',
    async (change) => {
      const pending = deferred<Response>()
      apiFetch.mockReturnValueOnce(pending.promise)
      const { unmount } = render(<SettingsPage />)
      fireEvent.click(
        openSettingsDeletion().getByRole('button', {
          name: 'deleteAccountConfirm',
        })
      )
      if (change === 'unmount') unmount()
      else
        act(() => {
          useAuthStore.getState().startSession('replacement-token')
          useAuthStore.getState().setUser({ ...user, id: 3 })
        })
      expect(apiFetch.mock.calls[0][1].signal.aborted).toBe(true)
      await act(async () =>
        pending.resolve(new Response(null, { status: 204 }))
      )
      expect(useAuthStore.getState().accessToken).toBe(
        change === 'session' ? 'replacement-token' : 'original-token'
      )
      expect(push).not.toHaveBeenCalled()
    }
  )
})

describe('admin account deletion', () => {
  const remove = vi.fn()
  beforeEach(() => {
    remove.mockReset()
    useAuthStore.getState().setUser({ ...user, role: 'admin' })
    apiFetch.mockImplementation((url: string, options?: RequestInit) => {
      if (options?.method === 'DELETE') return remove()
      if (url === '/api/admin/stats') {
        return Promise.resolve(
          Response.json({
            users_active: 1,
            users_total: 1,
          })
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify({ items: [listedUser], total: 1 }))
      )
    })
  })

  async function openAdminDeletion() {
    const buttons = await screen.findAllByRole('button', { name: 'delete' })
    fireEvent.click(buttons[0])
    return within(screen.getByRole('alertdialog'))
  }

  it.each(rejections)(
    'keeps the user and modal after %s %s',
    async (status, detail, key) => {
      remove.mockResolvedValueOnce(response(detail, status))
      render(<AdminUsersPage />)
      const dialog = await openAdminDeletion()
      const callsBeforeDelete = apiFetch.mock.calls.length
      fireEvent.click(dialog.getByRole('button', { name: 'deleteConfirm' }))
      await waitFor(() =>
        expect(dialog.getByRole('alert')).toHaveTextContent(key)
      )
      expect(apiFetch).toHaveBeenCalledTimes(callsBeforeDelete + 1)
      expect(screen.getAllByText('Other learner').length).toBeGreaterThan(0)
      expect(
        dialog.getByRole('button', { name: 'deleteConfirm' })
      ).toBeEnabled()
    }
  )

  it('keeps transport failure retryable and refreshes the list only on success', async () => {
    remove
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    render(<AdminUsersPage />)
    const dialog = await openAdminDeletion()
    const callsBeforeDelete = apiFetch.mock.calls.length
    fireEvent.click(dialog.getByRole('button', { name: 'deleteConfirm' }))
    await waitFor(() =>
      expect(dialog.getByRole('alert')).toHaveTextContent('failed')
    )
    fireEvent.click(dialog.getByRole('button', { name: 'deleteConfirm' }))
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    )
    const refreshedPaths = apiFetch.mock.calls
      .slice(callsBeforeDelete + 2)
      .map(([url]) => url)
    expect(refreshedPaths).toHaveLength(2)
    expect(refreshedPaths).toContain('/api/admin/stats')
    expect(refreshedPaths).toContainEqual(
      expect.stringMatching(/^\/api\/admin\/users\?/)
    )
    expect(useAuthStore.getState().accessToken).toBe('original-token')
  })

  it.each(['session', 'unmount'] as const)(
    'ignores a late success after %s',
    async (change) => {
      const pending = deferred<Response>()
      remove.mockReturnValueOnce(pending.promise)
      const { unmount } = render(<AdminUsersPage />)
      const dialog = await openAdminDeletion()
      fireEvent.click(dialog.getByRole('button', { name: 'deleteConfirm' }))
      const calls = apiFetch.mock.calls.length
      const signal = apiFetch.mock.calls[calls - 1][1].signal
      if (change === 'unmount') unmount()
      else act(() => useAuthStore.getState().startSession('replacement-token'))
      expect(signal.aborted).toBe(true)
      await act(async () =>
        pending.resolve(new Response(null, { status: 204 }))
      )
      expect(apiFetch).toHaveBeenCalledTimes(calls)
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    }
  )
})
