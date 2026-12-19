import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import React from 'react'

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement('a', { href: String(href), ...props }, children),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '7' }),
  usePathname: () => '/admin/users/7',
}))

const { mockApiFetch } = vi.hoisted(() => ({
  mockApiFetch: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  apiFetch: mockApiFetch,
}))

import AdminUserStatsPage from '@/app/(app)/admin/users/[id]/page'

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const user = {
  id: 7,
  username: 'ada',
  display_name: 'Ada',
  email: 'ada@example.com',
  role: 'user',
  native_language: 'en',
  is_active: true,
  is_verified: true,
  stripe_customer_id: 'cus_test',
  conversation_weekly_sessions: 5,
  conversation_daily_minutes: 10,
  conversation_weekly_minutes: 30,
  monthly_tokens_limit: 1000,
}

const stats = {
  user_id: 7,
  current_cefr: 'A1',
  current_unit: null,
  plan_duration_weeks: null,
  completion_test_score: null,
  xp_total: 100,
  streak_current: 2,
  active_days: 3,
  lessons_completed: 4,
  exercises_correct: 8,
  exercises_total: 10,
  chat_messages_sent: 6,
  tokens_total: 20,
  tokens_chat: 12,
  tokens_conversation: 8,
  per_language: [],
}

describe('AdminUserStatsPage', () => {
  beforeEach(() => {
    mockApiFetch.mockReset()
    mockApiFetch.mockImplementation(async (url: string) => {
      if (url === '/api/admin/users/7') return jsonResponse(user)
      if (url === '/api/admin/users/7/stats') return jsonResponse(stats)
      if (url === '/api/admin/users/7/quota') return jsonResponse({})
      return jsonResponse({}, 404)
    })
  })

  it.each(['unverifyEmail'])(
    'locks the %s confirmation while the change is pending',
    async (action) => {
      render(<AdminUserStatsPage />)
      fireEvent.click(await screen.findByRole('button', { name: action }))

      const request = Promise.withResolvers<Response>()
      mockApiFetch.mockReturnValueOnce(request.promise)
      const dialog = within(screen.getByRole('alertdialog'))
      const confirm = dialog.getByRole('button', { name: action })
      fireEvent.click(confirm)
      expect(confirm).toBeDisabled()
      expect(dialog.getByRole('button', { name: 'cancel' })).toBeDisabled()
      fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
      expect(confirm).toBeInTheDocument()
      await act(async () => request.resolve(jsonResponse(user)))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    }
  )
})
