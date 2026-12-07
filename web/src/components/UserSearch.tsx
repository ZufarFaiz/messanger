import { useEffect, useState } from 'react'
import { searchUsers } from '../api/auth'
import { ru } from '../i18n/ru'
import type { PublicUser } from '../types'

interface UserSearchProps {
  excludeUserId?: string
  onSelect: (user: PublicUser) => void
  selected?: PublicUser | null
  placeholder?: string
}

export function UserSearch({
  excludeUserId,
  onSelect,
  selected,
  placeholder = ru.searchPlaceholder,
}: UserSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PublicUser[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const value = query.trim()
    if (value.length < 2) {
      setResults([])
      setError(null)
      return
    }

    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(null)
      void searchUsers(value)
        .then((users) => {
          setResults(users.filter((user) => user.id !== excludeUserId))
        })
        .catch((err: unknown) => {
          setResults([])
          setError(err instanceof Error ? err.message : 'Ошибка поиска')
        })
        .finally(() => setLoading(false))
    }, 300)

    return () => window.clearTimeout(timer)
  }, [query, excludeUserId])

  return (
    <div className="user-search">
      <label>
        {ru.findUser}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
        />
      </label>
      {selected && (
        <div className="selected-user">
          {ru.selected} <strong>{selected.username}</strong>
          <span className="muted"> {selected.id}</span>
        </div>
      )}
      {loading && <div className="muted search-hint">{ru.searching}</div>}
      {error && <div className="error-banner">{error}</div>}
      {!loading && query.trim().length >= 2 && results.length === 0 && !error && (
        <div className="muted search-hint">{ru.noUsersFound}</div>
      )}
      {results.length > 0 && (
        <ul className="user-search-results">
          {results.map((user) => (
            <li key={user.id}>
              <button type="button" className="user-result" onClick={() => onSelect(user)}>
                <strong>{user.username}</strong>
                <span className="muted">{user.id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
