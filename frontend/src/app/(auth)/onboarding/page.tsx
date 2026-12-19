'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { apiFetch, restoreAccessToken } from '@/lib/api'
import { mapUser } from '@/lib/mappers'
import { useAuthStore } from '@/store/auth'
import { useLanguageStore } from '@/store/language'
import TargetLanguageSelector from '@/components/TargetLanguageSelector'
import {
  DEFAULT_TARGET_LANGUAGE,
  getLanguageByCode,
} from '@/lib/target-languages'

const LEARNING_GOALS = [
  'travel',
  'work',
  'academic',
  'daily',
  'media',
  'emigration',
  'exams',
  'social',
] as const

type LearningGoal = (typeof LEARNING_GOALS)[number]

export default function OnboardingPage() {
  const t = useTranslations('onboarding')
  const tCommon = useTranslations('common')
  const tLang = useTranslations('targetLanguages')
  const router = useRouter()
  const searchParams = useSearchParams()
  const setUser = useAuthStore((s) => s.setUser)
  const user = useAuthStore((s) => s.user)
  const fetchLanguages = useLanguageStore((s) => s.fetchLanguages)
  const availableLanguageCodes = useLanguageStore(
    (s) => s.availableLanguageCodes
  )

  const isNewLanguage = searchParams.get('new') === 'true'
  const queryLanguage = searchParams.get('language')

  const [step, setStep] = useState<1 | 2>(1)
  const [targetLanguage, setTargetLanguage] = useState(
    queryLanguage ?? DEFAULT_TARGET_LANGUAGE
  )
  const [selectedGoals, setSelectedGoals] = useState<LearningGoal[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [languagesLoaded, setLanguagesLoaded] = useState(false)
  const [languagesError, setLanguagesError] = useState(false)
  const profileRequest = useRef<AbortController | null>(null)
  const languageRequest = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      profileRequest.current?.abort()
      languageRequest.current?.abort()
    },
    []
  )

  const targetLanguageName = tLang(
    getLanguageByCode(targetLanguage)?.iso639 ??
      DEFAULT_TARGET_LANGUAGE.split('-')[0]
  )

  const loadLanguages = useCallback(async () => {
    languageRequest.current?.abort()
    const controller = new AbortController()
    languageRequest.current = controller
    const { sessionVersion } = useAuthStore.getState()
    const obsolete = () =>
      controller.signal.aborted ||
      useAuthStore.getState().sessionVersion !== sessionVersion
    setLanguagesLoaded(false)
    setLanguagesError(false)
    try {
      if (!useAuthStore.getState().accessToken) {
        await restoreAccessToken(controller.signal)
      }
      if (obsolete()) return
      const loaded = await fetchLanguages(controller.signal)
      if (obsolete()) return
      if (!loaded) throw new Error('Language lookup failed')
      const codes = useLanguageStore.getState().availableLanguageCodes
      setTargetLanguage((current) =>
        codes.length > 0 && !codes.includes(current) ? codes[0] : current
      )
    } catch {
      if (!obsolete()) setLanguagesError(true)
    } finally {
      if (!obsolete()) setLanguagesLoaded(true)
    }
  }, [fetchLanguages])

  useEffect(() => {
    void loadLanguages()
    return () => languageRequest.current?.abort()
  }, [loadLanguages])

  function toggleGoal(goal: LearningGoal) {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    )
  }

  const languageReady =
    languagesLoaded &&
    !languagesError &&
    availableLanguageCodes.includes(targetLanguage)

  async function handleStep1(e: React.FormEvent) {
    e.preventDefault()
    if (!languageReady) return
    setStep(2)
  }

  const totalSteps = 2

  async function handleStep2() {
    profileRequest.current?.abort()
    const controller = new AbortController()
    profileRequest.current = controller
    const { sessionVersion } = useAuthStore.getState()
    const obsolete = () =>
      controller.signal.aborted ||
      useAuthStore.getState().sessionVersion !== sessionVersion
    setLoading(true)
    setError('')
    try {
      if (!useAuthStore.getState().accessToken) {
        await restoreAccessToken(controller.signal)
      }
      if (obsolete()) return
      const body: Record<string, unknown> = {
        target_language: targetLanguage,
        learning_goals: selectedGoals,
      }
      const { preferenceRevisions } = useAuthStore.getState()
      const res = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(t('saveFailed'))
      const updated = await res.json()
      if (obsolete()) return
      const mapped = mapUser(updated, user)
      setUser(mapped, preferenceRevisions)
      router.push('/dashboard')
    } catch {
      if (!obsolete()) setError(t('saveFailed'))
    } finally {
      if (!obsolete()) setLoading(false)
    }
  }

  return (
    <div className="bg-fl-bg flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-2xl">
        <div className="mb-10 flex flex-col items-center">
          <Image
            src="/logo.png"
            alt="OpenLingo"
            width={80}
            height={80}
            className="mb-4"
          />
          <h1 className="text-fl-fg font-code text-xl font-bold tracking-widest uppercase">
            OpenLingo
          </h1>
          <p className="text-fl-caption text-fl-muted-2 mt-1 font-mono tracking-widest uppercase">
            {tCommon('tagline')}
          </p>
        </div>

        <div className="border-fl-border bg-fl-surface border p-8">
          {/* Step indicator */}
          <div className="border-fl-border mb-6 flex items-center justify-between gap-2 border-b pb-4">
            <div className="flex items-center gap-2">
              <span className="text-fl-label text-fl-muted-2">●</span>
              <span className="text-fl-muted-2 font-mono text-xs tracking-widest uppercase">
                {step === 1
                  ? isNewLanguage
                    ? t('newLanguageHeadline')
                    : t('title')
                  : t('goals.title')}
              </span>
            </div>
            <span className="text-fl-hint text-fl-muted-4 font-mono tabular-nums">
              {step}/{totalSteps}
            </span>
          </div>

          {error && (
            <div className="border-fl-error/40 text-fl-error mb-5 border px-4 py-3 font-mono text-xs tracking-wide">
              ✕ {error}
            </div>
          )}

          {/* Step 1: Language */}
          {step === 1 && (
            <form onSubmit={handleStep1} className="space-y-6">
              <p className="text-fl-fg mb-4 font-mono text-sm">
                {isNewLanguage ? t('newLanguageSubtitle') : t('subtitle')}
              </p>
              <div>
                <label className="text-fl-muted-2 mb-3 block font-mono text-xs tracking-widest uppercase">
                  {t('chooseVariant')}
                </label>
                {!languagesLoaded ? (
                  <div
                    role="status"
                    className="border-fl-border text-fl-muted-2 border px-4 py-3 text-sm"
                  >
                    {tCommon('loading')}
                  </div>
                ) : !languagesError && availableLanguageCodes.length > 0 ? (
                  <TargetLanguageSelector
                    value={targetLanguage}
                    onChange={setTargetLanguage}
                    availableCodes={availableLanguageCodes}
                  />
                ) : (
                  <div className="space-y-3 text-center">
                    <p className="text-fl-muted-2 font-mono text-xs">
                      {t('saveFailed')}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadLanguages()}
                      className="fl-btn-secondary"
                    >
                      {tCommon('retry')}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={!languageReady}
                className="fl-btn-primary w-full"
              >
                {tCommon('next')}
              </button>
            </form>
          )}

          {/* Step 2: Learning goals */}
          {step === 2 && (
            <div className="space-y-5">
              <p className="text-fl-fg font-mono text-sm">
                {t('goals.subtitle', { language: targetLanguageName })}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {LEARNING_GOALS.map((goal) => {
                  const active = selectedGoals.includes(goal)
                  return (
                    <label
                      key={goal}
                      className="fl-btn-secondary justify-start text-left"
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        disabled={loading}
                        onChange={() => toggleGoal(goal)}
                        className="accent-fl-accent shrink-0"
                      />
                      {t(`goals.${goal}`)}
                    </label>
                  )
                })}
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleStep2()}
                className="fl-btn-primary w-full"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                    {tCommon('saving')}
                  </>
                ) : error ? (
                  tCommon('retry')
                ) : (
                  t('continue')
                )}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleStep2()}
                className="fl-btn-text w-full"
              >
                {t('goals.skip')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
