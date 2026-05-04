import { Outlet } from 'react-router-dom'
import '../App.css'

export function AppShell() {
  return (
    <div className="app-shell">
      <div className="app-shell__inner">
        <header className="app-shell__header">
          <div className="brand">
            <p className="brand__eyebrow">Competency Task</p>
            <h1 className="brand__title">Full-Stack To-Do Application</h1>
            <p className="brand__summary">
              React, Vite, React Router, Axios, and FastAPI working together with
              token-based authentication.
            </p>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  )
}
