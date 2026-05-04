import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { api, getErrorMessage } from '../lib/api'

type RegisterFormState = {
  full_name: string
  email: string
  password: string
}

export function RegisterPage() {
  const [form, setForm] = useState<RegisterFormState>({
    full_name: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      await api.post('/register', form)
      navigate('/login', {
        replace: true,
        state: { message: 'Registration completed. Sign in to continue.' },
      })
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Unable to create the account.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="surface auth-grid">
      <div className="auth-panel auth-panel--accent">
        <div className="auth-panel__stack">
          <div>
            <h2>Create your account</h2>
            <p>Set up a user, then continue through the login flow into the protected route.</p>
          </div>
          <ul className="auth-panel__list">
            <li>Passwords are stored as hashes, not plaintext.</li>
            <li>Frontend requests route through Axios with a shared API client.</li>
            <li>Protected app data stays behind bearer-token verification.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <div className="card__header">
          <h2>Register</h2>
          <p>Complete the form below to create your user account.</p>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          {error ? <div className="error-banner">{error}</div> : null}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="register-name">Full name</label>
              <input
                id="register-name"
                type="text"
                value={form.full_name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, full_name: event.target.value }))
                }
                placeholder="Taylor Morgan"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="register-email">Email</label>
              <input
                id="register-email"
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((current) => ({ ...current, password: event.target.value }))
                }
                placeholder="Minimum 8 characters"
                required
              />
            </div>
          </div>

          <div className="button-row">
            <button className="button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? <LoadingSpinner /> : 'Create account'}
            </button>
            <Link className="button-ghost" to="/login">
              Back to sign in
            </Link>
          </div>
        </form>
      </div>
    </section>
  )
}
