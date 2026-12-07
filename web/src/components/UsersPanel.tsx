import { ru } from '../i18n/ru'
import type { PublicUser } from '../types'

interface UsersPanelProps {
  users: PublicUser[]
  loading: boolean
  busyUserId: string | null
  onOpenChat: (user: PublicUser) => void
}

export function UsersPanel({ users, loading, busyUserId, onOpenChat }: UsersPanelProps) {
  if (loading) {
    return <div className="empty-state">{ru.loadingUsers}</div>
  }

  if (users.length === 0) {
    return <div className="empty-state">{ru.noUsers}</div>
  }

  return (
    <ul className="users-list">
      {users.map((user) => (
        <li key={user.id}>
          <button
            type="button"
            className="user-item"
            disabled={busyUserId === user.id}
            onClick={() => onOpenChat(user)}
          >
            <span className="avatar">{user.username.slice(0, 1).toUpperCase()}</span>
            <span className="chat-item-text">
              <strong>{user.username}</strong>
              <span className="muted">
                {busyUserId === user.id ? ru.opening : ru.tapToChat}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
