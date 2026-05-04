import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { api, getErrorMessage } from '../lib/api'
import { clearStoredToken } from '../lib/auth'
import type { ProtectedResponse, Todo, UserResponse } from '../types'

type TodoSummary = {
  total: number
  completed: number
  open: number
}

function getSummary(todos: Todo[]): TodoSummary {
  const completed = todos.filter((todo) => todo.completed).length

  return {
    total: todos.length,
    completed,
    open: todos.length - completed,
  }
}

export function DashboardPage() {
  const [user, setUser] = useState<UserResponse | null>(null)
  const [todos, setTodos] = useState<Todo[]>([])
  const [newTodo, setNewTodo] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    async function loadData() {
      setError('')

      try {
        const [protectedResponse, todoResponse] = await Promise.all([
          api.get<ProtectedResponse>('/protected'),
          api.get<Todo[]>('/todos'),
        ])

        setUser(protectedResponse.data.user)
        setTodos(todoResponse.data)
      } catch (loadError) {
        setError(getErrorMessage(loadError, 'Unable to load the protected route.'))
        clearStoredToken()
        navigate('/login', { replace: true })
      } finally {
        setIsLoading(false)
      }
    }

    void loadData()
  }, [navigate])

  async function createTodo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!newTodo.trim()) {
      return
    }

    setError('')
    setIsCreating(true)

    try {
      const response = await api.post<Todo>('/todos', { title: newTodo.trim() })
      setTodos((current) => [response.data, ...current])
      setNewTodo('')
    } catch (createError) {
      setError(getErrorMessage(createError, 'Unable to create the to-do item.'))
    } finally {
      setIsCreating(false)
    }
  }

  async function toggleTodo(todo: Todo) {
    setError('')

    try {
      const response = await api.patch<Todo>(`/todos/${todo.id}`, {
        completed: !todo.completed,
      })
      setTodos((current) => current.map((item) => (item.id === todo.id ? response.data : item)))
    } catch (updateError) {
      setError(getErrorMessage(updateError, 'Unable to update the to-do item.'))
    }
  }

  async function removeTodo(todoId: number) {
    setError('')

    try {
      await api.delete(`/todos/${todoId}`)
      setTodos((current) => current.filter((todo) => todo.id !== todoId))
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, 'Unable to delete the to-do item.'))
    }
  }

  function handleLogout() {
    clearStoredToken()
    navigate('/login', { replace: true })
  }

  const summary = getSummary(todos)

  if (isLoading) {
    return (
      <section className="surface card">
        <div className="page-stack">
          <h2>Loading workspace</h2>
          <p className="muted">Verifying the token and fetching account data.</p>
          <LoadingSpinner dark />
        </div>
      </section>
    )
  }

  return (
    <section className="dashboard-layout">
      <div className="surface dashboard-hero">
        <div>
          <h2>Protected workspace</h2>
          <p>
            Signed in as <strong>{user?.full_name}</strong>. The token was validated through
            the protected API route.
          </p>
        </div>
        <div className="dashboard-actions">
          <button className="button-secondary" type="button" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <div className="dashboard-grid">
        <div className="surface todo-panel todo-stack">
          <div className="card__header">
            <h2>To-do list</h2>
            <p>Add items, mark them complete, and remove them through authenticated API calls.</p>
          </div>

          <form className="todo-form" onSubmit={createTodo}>
            <div className="field">
              <label htmlFor="todo-title">New item</label>
              <input
                id="todo-title"
                type="text"
                value={newTodo}
                onChange={(event) => setNewTodo(event.target.value)}
                placeholder="Prepare release notes"
                required
              />
            </div>
            <button className="button" type="submit" disabled={isCreating}>
              {isCreating ? <LoadingSpinner /> : 'Add'}
            </button>
          </form>

          {todos.length === 0 ? (
            <div className="empty-state">
              <p>No items yet. Create the first task to exercise the protected endpoints.</p>
            </div>
          ) : (
            <ul className="todo-list">
              {todos.map((todo) => (
                <li
                  key={todo.id}
                  className={todo.completed ? 'todo-item todo-item--complete' : 'todo-item'}
                >
                  <div>
                    <p className="todo-item__title">{todo.title}</p>
                    <p className="todo-item__meta">
                      Created {new Date(todo.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="todo-item__actions">
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() => void toggleTodo(todo)}
                    >
                      {todo.completed ? 'Reopen' : 'Complete'}
                    </button>
                    <button
                      className="button-ghost"
                      type="button"
                      onClick={() => void removeTodo(todo.id)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="surface profile-panel page-stack">
          <div>
            <h2>Session details</h2>
            <p className="muted">Current authenticated user</p>
          </div>
          <div className="metric-row">
            <div className="metric-card">
              <strong>{summary.total}</strong>
              <span>Total items</span>
            </div>
            <div className="metric-card">
              <strong>{summary.open}</strong>
              <span>Open</span>
            </div>
            <div className="metric-card">
              <strong>{summary.completed}</strong>
              <span>Completed</span>
            </div>
          </div>
          <div className="page-stack">
            <div>
              <strong>Name</strong>
              <p className="muted">{user?.full_name}</p>
            </div>
            <div>
              <strong>Email</strong>
              <p className="muted">{user?.email}</p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
