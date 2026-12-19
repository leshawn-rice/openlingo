import { describe, it, expect } from 'vitest'
import { mapUser, mapUserLanguageInfo } from '@/lib/mappers'
import type { User } from '@/store/auth'

describe('mapUser', () => {
  const rawFull = {
    id: 1,
    username: 'john',
    display_name: 'John Doe',
    email: 'john@example.com',
    marketing_email_opt_in: true,
    native_language: 'es',
    target_language: 'en',
    role: 'user' as const,
    conversation_max_duration: 300,
    conversation_inactivity_timeout: 30,
    avatar: 'https://example.com/avatar.png',
    is_verified: true,
    bio: 'Hello',
    learning_goals: ['travel', 'work'],
    dismissed_dashboard_banner_revision: 4,
  }

  it('maps snake_case API response to camelCase User', () => {
    const user = mapUser(rawFull)

    expect(user).toEqual({
      id: 1,
      username: 'john',
      displayName: 'John Doe',
      email: 'john@example.com',
      marketing_email_opt_in: true,
      native_language: 'es',
      target_language: 'en',
      role: 'user',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
      avatar: 'https://example.com/avatar.png',
      is_verified: true,
      bio: 'Hello',
      learning_goals: ['travel', 'work'],
      ui_locale: null,
      dismissed_dashboard_banner_revision: 4,
    })
  })

  it('falls back to current user for optional fields absent in PATCH response', () => {
    const current: User = {
      id: 1,
      username: 'john',
      displayName: 'John Doe',
      role: 'user',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
      avatar: 'old-avatar.png',
      is_verified: true,
      bio: 'old bio',
      learning_goals: ['travel'],
    }

    const patchResponse = {
      id: 1,
      username: 'john',
      display_name: 'John Updated',
      role: 'user',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
    }

    const user = mapUser(patchResponse, current)

    expect(user.displayName).toBe('John Updated')
    expect(user.avatar).toBe('old-avatar.png')
    expect(user.bio).toBe('old bio')
    expect(mapUser({ ...patchResponse, bio: null }, current).bio).toBeNull()
    expect(user.learning_goals).toEqual(['travel'])
  })

  it('uses safe defaults when no current user and optional fields missing', () => {
    const minimal = {
      id: 2,
      username: 'jane',
      display_name: 'Jane',
      role: 'admin',
      conversation_max_duration: 600,
      conversation_inactivity_timeout: 60,
    }

    const user = mapUser(minimal)

    expect(user.marketing_email_opt_in).toBeUndefined()
    expect(user.avatar).toBeNull()
    expect(user.is_verified).toBe(true)
    expect(user.bio).toBeNull()
    expect(user.learning_goals).toBeNull()
    expect(user.dismissed_dashboard_banner_revision).toBeNull()
  })

  it('only carries confirmed marketing preferences across responses for the same account', () => {
    const current = mapUser(rawFull)
    expect(mapUser({ id: 1 }, current).marketing_email_opt_in).toBe(true)
    expect(mapUser({ id: 2 }, current).marketing_email_opt_in).toBeUndefined()
    expect(
      mapUser({ ...rawFull, marketing_email_opt_in: false }, current)
        .marketing_email_opt_in
    ).toBe(false)
    expect(
      mapUser({ ...rawFull, marketing_email_opt_in: 'false' })
        .marketing_email_opt_in
    ).toBeUndefined()
  })

  it('prefers API data over current user when both present', () => {
    const current: User = {
      id: 1,
      username: 'john',
      displayName: 'Old Name',
      role: 'user',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
      avatar: 'old.png',
      bio: 'old',
      learning_goals: ['old'],
    }

    const apiData = {
      id: 1,
      username: 'john',
      display_name: 'New Name',
      role: 'admin',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
      avatar: 'new.png',
      bio: 'new bio',
      learning_goals: ['new'],
    }

    const user = mapUser(apiData, current)

    expect(user.displayName).toBe('New Name')
    expect(user.role).toBe('admin')
    expect(user.avatar).toBe('new.png')
    expect(user.bio).toBe('new bio')
    expect(user.learning_goals).toEqual(['new'])
  })

  it('preserves explicit null avatar from API response', () => {
    const current: User = {
      id: 1,
      username: 'john',
      displayName: 'John Doe',
      role: 'user',
      conversation_max_duration: 300,
      conversation_inactivity_timeout: 30,
      avatar: 'old.png',
    }

    const user = mapUser(
      {
        id: 1,
        username: 'john',
        display_name: 'John Doe',
        role: 'user',
        conversation_max_duration: 300,
        conversation_inactivity_timeout: 30,
        avatar: null,
      },
      current
    )

    expect(user.avatar).toBeNull()
  })
})

describe('mapUserLanguageInfo', () => {
  it('maps full API response with plan and progress', () => {
    const raw = {
      target_language: 'es-ES',
      is_active: true,
      plan: {
        id: 1,
        cefr_level: 'B1',
        progress_day: 42,
        total_days: 48,
        completion_pct: 87.5,
      },
      progress: {
        total_xp: 12500,
        current_streak: 23,
        lessons_completed: 38,
      },
    }

    const result = mapUserLanguageInfo(raw)

    expect(result).toEqual({
      target_language: 'es-ES',
      is_active: true,
      plan: {
        id: 1,
        cefr_level: 'B1',
        progress_day: 42,
        total_days: 48,
        completion_pct: 87.5,
      },
      progress: {
        total_xp: 12500,
        current_streak: 23,
        lessons_completed: 38,
      },
    })
  })

  it('maps null plan to null', () => {
    const raw = {
      target_language: 'it-IT',
      is_active: false,
      plan: null,
      progress: null,
    }

    const result = mapUserLanguageInfo(raw)

    expect(result).toEqual({
      target_language: 'it-IT',
      is_active: false,
      plan: null,
      progress: null,
    })
  })

  it('maps null cefr_level to null', () => {
    const raw = {
      target_language: 'pt-PT',
      is_active: true,
      plan: {
        id: 3,
        cefr_level: null,
        progress_day: 0,
        total_days: 60,
        completion_pct: 0,
      },
      progress: null,
    }

    const result = mapUserLanguageInfo(raw)

    expect(result.plan).toBeDefined()
    expect(result.plan!.cefr_level).toBeNull()
    expect(result.progress).toBeNull()
  })

  it('maps missing plan to null', () => {
    const raw = {
      target_language: 'en-US',
      is_active: false,
    }

    const result = mapUserLanguageInfo(raw)

    expect(result.plan).toBeNull()
    expect(result.progress).toBeNull()
  })

  it('maps plan with progress but null cefr_level', () => {
    const raw = {
      target_language: 'en-GB',
      is_active: true,
      plan: {
        id: 2,
        cefr_level: null,
        progress_day: 10,
        total_days: 60,
        completion_pct: 16.7,
      },
      progress: {
        total_xp: 500,
        current_streak: 3,
        lessons_completed: 4,
      },
    }

    const result = mapUserLanguageInfo(raw)

    expect(result.plan).toEqual({
      id: 2,
      cefr_level: null,
      progress_day: 10,
      total_days: 60,
      completion_pct: 16.7,
    })
    expect(result.progress).toEqual({
      total_xp: 500,
      current_streak: 3,
      lessons_completed: 4,
    })
  })
})
