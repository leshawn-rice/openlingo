'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { apiFetch } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { useRouter } from 'next/navigation'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useLogout } from '@/hooks/useLogout'
import { ProfileSection } from '@/components/settings/ProfileSection'
import { MemoriesSection } from '@/components/settings/MemoriesSection'
import { PrivacySection } from '@/components/settings/PrivacySection'

export default function AccountSettingsPage() {
  const t = useTranslations('settings')
  const tCommon = useTranslations('common')
  const user = useAuthStore((s) => s.user)
  const sessionVersion = useAuthStore((s) => s.sessionVersion)
  const logout = useAuthStore((s) => s.logout)
  const router = useRouter()
  const logoutDialog = useLogout()

  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const deleteRequest = useRef<AbortController | null>(null)
  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (
        state.sessionVersion !== previous.sessionVersion ||
        state.user?.id !== previous.user?.id
      ) {
        deleteRequest.current?.abort()
        deleteRequest.current = null
        setDeleting(false)
        setDeleteConfirm(false)
        setDeleteError('')
      }
    })
    return () => {
      unsubscribe()
      deleteRequest.current?.abort()
      deleteRequest.current = null
    }
  }, [])

  async function handleDeleteAccount() {
    if (deleteRequest.current) return
    const controller = new AbortController()
    deleteRequest.current = controller
    const { sessionVersion, user: owner } = useAuthStore.getState()
    const isCurrent = () =>
      !controller.signal.aborted &&
      useAuthStore.getState().sessionVersion === sessionVersion &&
      useAuthStore.getState().user?.id === owner?.id
    setDeleting(true)
    setDeleteError('')
    try {
      const res = await apiFetch('/api/auth/me', {
        method: 'DELETE',
        signal: controller.signal,
      })
      if (!isCurrent()) return
      if (!res.ok) {
        setDeleteError('failed')
        return
      }
      logout()
      router.push('/login')
    } catch {
      if (isCurrent()) setDeleteError('failed')
    } finally {
      if (isCurrent()) setDeleting(false)
      if (deleteRequest.current === controller) deleteRequest.current = null
    }
  }

  return (
    <>
      <ProfileSection title={t('cardProfileAccess')} />
      {user && (
        <section
          id="memories"
          aria-label={t('sectionMemory')}
          key={`${sessionVersion}:${user.id}`}
        >
          <MemoriesSection />
        </section>
      )}
      <PrivacySection />
      <div className="border-fl-border bg-fl-surface border p-6">
        <div className="border-fl-border mb-4 flex items-center gap-2 border-b pb-4">
          <span className="text-fl-label text-fl-muted-2">●</span>
          <span className="text-fl-label text-fl-muted-2 font-mono tracking-widest uppercase">
            {t('cardSessionSecurity')}
          </span>
        </div>
        <div className="space-y-2">
          <button
            onClick={logoutDialog.show}
            className="fl-btn-secondary w-full"
          >
            {tCommon('logout')}
          </button>
        </div>
      </div>
      {user && user.role !== 'admin' && (
        <div className="border-fl-error/40 bg-fl-surface border p-6">
          <button
            onClick={() => {
              setDeleteError('')
              setDeleteConfirm(true)
            }}
            disabled={deleting}
            className="fl-btn-danger-outline w-full"
          >
            {t('deleteAccount')}
          </button>
        </div>
      )}

      <ConfirmDialog
        open={logoutDialog.open}
        title={tCommon('logoutConfirmTitle')}
        message={tCommon('logoutConfirmMessage')}
        confirmLabel={tCommon('logout')}
        confirming={logoutDialog.confirming}
        error={logoutDialog.failed && tCommon('errorMessage')}
        onConfirm={logoutDialog.confirm}
        onCancel={logoutDialog.cancel}
      />

      {deleteConfirm && (
        <DeleteAccountDialog
          deleting={deleting}
          error={deleteError}
          onConfirm={handleDeleteAccount}
          onCancel={() => setDeleteConfirm(false)}
        />
      )}
    </>
  )
}

function DeleteAccountDialog({
  deleting,
  error,
  onConfirm,
  onCancel,
}: {
  deleting: boolean
  error: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const t = useTranslations('settings')
  const tDeletion = useTranslations('accountDeletion')

  return (
    <ConfirmDialog
      open
      title={t('deleteAccountTitle')}
      message={t('deleteAccountMessage')}
      confirmLabel={t('deleteAccountConfirm')}
      confirming={deleting}
      error={error ? tDeletion(error) : undefined}
      danger
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )
}
