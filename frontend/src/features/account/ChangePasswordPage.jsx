import { useState } from 'react'

import { Button } from '@/components/ui'
import { parseApiError } from '@/lib/api'
import { useSeo } from '@/lib/seo'

import { useChangePassword } from './api'

/*
 * Change password.
 *
 * The current password is required, which is what stops a borrowed unlocked
 * browser from becoming a permanent account takeover.
 *
 * **A known limitation, stated rather than hidden:** changing the password
 * does not currently end other sessions. `accounts/services/auth.py`'s
 * `change_password` sets the new password without blacklisting outstanding
 * refresh tokens, so a session opened with the old password keeps refreshing
 * for the rest of its 7-day lifetime. That is a server-side decision recorded
 * in docs/HANDOFF.md §4; the note below tells the user the truth in the
 * meantime rather than implying a protection they do not have.
 */
export default function ChangePasswordPage() {
  useSeo({ title: 'Change password', canonical: '/account/password', noIndex: true })

  const changePassword = useChangePassword()
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [status, setStatus] = useState({ kind: 'idle', message: '' })

  async function submit(event) {
    event.preventDefault()
    setStatus({ kind: 'idle', message: '' })

    // Checked here as well as server-side: a mismatch is the user's own typo,
    // and a round trip to be told so is a worse experience than an instant
    // answer. The server still validates everything that matters.
    if (form.next !== form.confirm) {
      setStatus({ kind: 'error', message: 'The two new passwords do not match.' })
      return
    }

    try {
      await changePassword.mutateAsync({
        current_password: form.current,
        new_password: form.next,
      })
      setForm({ current: '', next: '', confirm: '' })
      setStatus({ kind: 'success', message: 'Your password has been changed.' })
    } catch (err) {
      setStatus({
        kind: 'error',
        message: parseApiError(err).message || 'That password could not be changed.',
      })
    }
  }

  return (
    <section className="rounded-card bg-white p-4 shadow-el-1">
      <h2 className="text-base font-semibold text-ink">Change password</h2>
      <p className="mt-0.5 text-sm text-ink-muted">
        Use at least 8 characters, mixing letters and numbers.
      </p>

      <form onSubmit={submit} className="mt-4 flex max-w-md flex-col gap-3">
        <PasswordField
          id="current"
          label="Current password"
          autoComplete="current-password"
          value={form.current}
          onChange={(v) => setForm({ ...form, current: v })}
        />
        <PasswordField
          id="next"
          label="New password"
          autoComplete="new-password"
          value={form.next}
          onChange={(v) => setForm({ ...form, next: v })}
        />
        <PasswordField
          id="confirm"
          label="Confirm new password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(v) => setForm({ ...form, confirm: v })}
        />

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={changePassword.isPending}>
            {changePassword.isPending ? 'Changing…' : 'Change password'}
          </Button>
          <p role="status" aria-live="polite" className="text-sm">
            <span className={status.kind === 'error' ? 'text-danger' : 'text-success'}>
              {status.message}
            </span>
          </p>
        </div>
      </form>

      <p className="mt-4 rounded-card bg-page p-3 text-xs leading-relaxed text-ink-muted">
        Note: changing your password here does not yet sign you out on other
        devices. If you think someone else has access to your account, change
        the password and contact support.
      </p>
    </section>
  )
}

function PasswordField({ id, label, value, onChange, autoComplete }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        type="password"
        required
        minLength={8}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-card border border-line px-3 text-base text-ink focus:border-action"
      />
    </div>
  )
}
