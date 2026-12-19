---
description: "OpenLingo web integration with native apps: localized legal documents and email links."
applyTo: "frontend/src/app/app/legal/**, frontend/src/middleware.ts, frontend/src/i18n/catalog.ts, messages/*.json, backend/app/services/email_service.py"
---

# Mobile app integration

This specification owns the web behavior specific to native clients. The apps own their
navigation and presentation. `platform.instructions.md` owns authentication and account rules.

## Legal documents

The frontend serves two public HTML documents per interface language:

- `/app/legal/{locale}/terms` — terms of service.
- `/app/legal/{locale}/privacy` — privacy policy.

For example, `https://openlingo.info/app/legal/es/privacy` always serves the Spanish privacy
policy. The app chooses its **interface language**, independently of the learner's native
or study language, and uses English when its interface language is unavailable. Use the
exact identifiers in `SUPPORTED_LOCALES` (`frontend/src/lib/locales.ts`), including `zh-Hans`
and `zh-Hant`. Unknown locales and documents return 404.

`frontend/src/app/app/legal/[locale]/[document]/route.ts` generates both documents for every
supported locale at build time. `frontend/src/app/app/legal/document.ts` is the shared HTML
template. The URL determines the language; middleware skips browser language negotiation
and does not set a locale cookie. The documents require no session, run no scripts, and
include no website navigation, tracking, cookie banner or registration controls. The app
provides dismissal. Reading a document never changes legal acceptance.

The only source of legal copy is `legal.terms` and `legal.privacy` in `messages/{locale}.json`.
Keep titles, update dates, sections, lists, marketing disclosures and contact text identical
to the website. Do not copy translations into app bundles or maintain a second set of catalogs.
Text changes reach installed apps when the frontend is rebuilt and deployed. For structural
changes, update both renderers and check `frontend/tests/app/mobile-legal.test.tsx`, which
compares app documents with the public pages in every supported language.

The app documents are `noindex, nofollow` and stay out of the sitemap. `/terms` and `/privacy`
remain the public web pages with their own navigation. Legal URLs are ordinary HTTPS links,
not Universal Links.

## Email links

This installation does not serve `/.well-known/apple-app-site-association`, so no native app is
associated with its domain and email links open in the browser. The association served by upstream
OpenLingo named the upstream author's iOS app; publishing it from another domain would let that app
claim this domain's Universal Links and Password AutoFill credentials. Add an association only for
an app you control.

`GET /api/auth/verify-email?token=…` requires no session. It verifies the account identified
by the token, consumes the token on success and does not sign the user in or switch accounts.
An expired or previously consumed token returns HTTP 400. To request a new link, the signed-in
user calls `POST /api/auth/resend-verification` for their own account. This is not a Universal
Link. If the account is already verified, the backend returns success without sending email.
