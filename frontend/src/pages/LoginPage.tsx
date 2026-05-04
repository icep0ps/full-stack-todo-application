import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { api, getErrorMessage } from '../lib/api'
import { setStoredToken } from '../lib/auth'
import type { AuthResponse } from '../types'

type LoginFormState = {
  email: string
  password: string
}

export function LoginPage() {
  const [form, setForm] = useState<LoginFormState>({ email: '', password: '' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const successMessage =
    location.state && typeof location.state === 'object' && 'message' in location.state
      ? String(location.state.message)
      : ''

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await api.post<AuthResponse>('/login', form)
      setStoredToken(response.data.access_token)
      navigate('/app', { replace: true })
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'Unable to sign in.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="surface auth-grid">
      <div className="auth-panel auth-panel--accent">
        <div className="auth-panel__stack">
          <div>
            <h2>Welcome back</h2>
            <p>Authenticate with your account, verify your token, and manage your to-do list.</p>
          </div>
          <div className="metric-row">
            <div className="metric-card">
              <strong>JWT</strong>
              <span>Bearer-based access flow</span>
            </div>
            <div className="metric-card">
              <strong>FastAPI</strong>
              <span>Logged and CORS-enabled API</span>
            </div>
            <div className="metric-card">
              <strong>Axios</strong>
              <span>Typed client with interceptors</span>
            </div>
          </div>
          <ul className="auth-panel__list">
            <li>Register new users with secure password hashing.</li>
            <li>Verify protected access before showing app data.</li>
            <li>Handle async loading states and invalid-token responses cleanly.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <div className="card__header">
          <h2>Sign in</h2>
          <p>Use the credentials you registered with to access the protected route.</p>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          {successMessage ? <div className="success-banner">{successMessage}</div> : null}
          {error ? <div className="error-banner">{error}</div> : null}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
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
              {isSubmitting ? <LoadingSpinner /> : 'Sign in'}
            </button>
            <Link className="button-ghost" to="/register">
              Create an account
            </Link>
          </div>
        </form>
      </div>
    </section>
  )
}
