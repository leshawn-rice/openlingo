import { redirect } from 'next/navigation'

// Paid plans were removed; keep old links working.
export default function PlanSettingsPage() {
  redirect('/settings/studies#usage')
}
