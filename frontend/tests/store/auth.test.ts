import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore, type User } from '@/store/auth'

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: null, user: null })
    localStorage.clear()
  })

  it('setTokens updates accessToken', () => {
    const version = useAuthStore.getState().sessionVersion
    useAuthStore.getState().setTokens('abc123')
    expect(useAuthStore.getState().accessToken).toBe('abc123')
    expect(useAuthStore.getState().sessionVersion).toBe(version)
  })

  it('advances session identity on login and logout, even with the same token', () => {
    const version = useAuthStore.getState().sessionVersion
    useAuthStore.getState().startSession('same-token')
    useAuthStore.getState().startSession('same-token')
    expect(useAuthStore.getState().sessionVersion).toBe(version + 2)
    useAuthStore.getState().logout()
    expect(useAuthStore.getState().sessionVersion).toBe(version + 3)
  })

  it('setUser updates user', () => {
    const user: User = {
      id: 1,
      username: 'test',
      displayName: 'Test',
      role: 'user',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
    }
    useAuthStore.getState().setUser(user)
    expect(useAuthStore.getState().user).toEqual(user)
  })

  it('updates the dismissed dashboard banner revision on the current user', () => {
    useAuthStore.setState({ user: { id: 1 } as User })

    useAuthStore.getState().setDismissedDashboardBannerRevision(8)

    expect(
      useAuthStore.getState().user?.dismissed_dashboard_banner_revision
    ).toBe(8)
  })

  it('logout clears token, user, and the current tour completion flag', () => {
    useAuthStore.setState({ accessToken: 'token', user: { id: 1 } as User })
    localStorage.setItem('fl_tour_done_v2', 'true')

    useAuthStore.getState().logout()

    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
    expect(localStorage.getItem('fl_tour_done_v2')).toBeNull()
  })
})
