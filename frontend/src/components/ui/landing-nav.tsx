'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Menu, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

interface LandingNavProps {
  hasSession: boolean
  navFeatures: string
  navReviews: string
  navFAQ: string
  showReviews: boolean
  signIn: string
  dashboard: string
}

export function LandingNav({
  hasSession,
  navFeatures,
  navReviews,
  navFAQ,
  showReviews,
  signIn,
  dashboard,
}: LandingNavProps) {
  const tCommon = useTranslations('common')
  const [open, setOpen] = useState(false)

  const links = (
    <>
      <a
        href="#features"
        onClick={() => setOpen(false)}
        className="fl-btn-text fl-btn-compact justify-start"
      >
        {navFeatures}
      </a>
      {showReviews && (
        <a
          href="#reviews"
          onClick={() => setOpen(false)}
          className="fl-btn-text fl-btn-compact justify-start"
        >
          {navReviews}
        </a>
      )}
      <a
        href="#faq"
        onClick={() => setOpen(false)}
        className="fl-btn-text fl-btn-compact justify-start"
      >
        {navFAQ}
      </a>
      <Link
        href={hasSession ? '/dashboard' : '/login'}
        onClick={() => setOpen(false)}
        className="fl-btn-secondary fl-btn-compact"
      >
        {hasSession ? dashboard : signIn}
      </Link>
    </>
  )

  return (
    <nav className="border-fl-border bg-fl-bg/80 sticky top-0 z-10 border-b backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <Image src="/logo.png" alt="OpenLingo" width={28} height={28} />
          <span className="text-fl-fg font-code text-sm font-bold tracking-widest uppercase">
            OpenLingo
          </span>
        </div>

        {/* Desktop links */}
        <div className="hidden items-center gap-2 md:flex">{links}</div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setOpen(!open)}
          className="fl-btn-icon md:hidden"
          aria-expanded={open}
          aria-controls="landing-mobile-navigation"
          aria-label={open ? tCommon('closeMenu') : tCommon('openMenu')}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile dropdown */}
      <div
        id="landing-mobile-navigation"
        className={`border-fl-border bg-fl-bg flex-col border-b px-6 pb-5 md:hidden ${open ? 'flex' : 'hidden'}`}
      >
        {open && links}
      </div>
    </nav>
  )
}
