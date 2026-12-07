import { useState, type FormEvent } from 'react'
import { ru } from '../i18n-ru'
import type { ChatType, MemberRef, PublicUser } from '../types'
import { UserSearch } from './UserSearch'

interface NewChatModalProps {
  open: boolean
  currentUserId: string
  onClose: () => void
  onCreateDirect: (userId: string, username: string) => Promise<void>
  onCreateGroup: (title: string, members: MemberRef[]) => Promise<void>
  onCreateChannel: (title: string, description: string, members: MemberRef[]) => Promise<void>
}

const typeLabel: Record<ChatType, string> = {
  DIRECT: ru.direct,
  GROUP: ru.group,
  CHANNEL: ru.channel,
}

export function NewChatModal({
  open,
  currentUserId,
  onClose,
  onCreateDirect,
  onCreateGroup,
  onCreateChannel,
}: NewChatModalProps) {
  const [type, setType] = useState<ChatType>('DIRECT')
  const [directUser, setDirectUser] = useState<PublicUser | null>(null)
  const [members, setMembers] = useState<PublicUser[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (!open) {
    return null
  }

  function resetForm() {
    setDirectUser(null)
    setMembers([])
    setTitle('')
    setDescription('')
    setError(null)
  }

  function addMember(user: PublicUser) {
    setMembers((current) => {
      if (current.some((item) => item.id === user.id) || user.id === currentUserId) {
        return current
      }
      return [...current, user]
    })
  }

  function removeMember(userId: string) {
    setMembers((current) => current.filter((item) => item.id !== userId))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (type === 'DIRECT') {
        if (!directUser) {
          throw new Error(ru.selectUserError)
        }
        await onCreateDirect(directUser.id, directUser.username)
      } else {
        const memberRefs = members.map((user) => ({ userId: user.id, username: user.username }))
        if (type === 'GROUP') {
          if (memberRefs.length < 1) {
            throw new Error(ru.addMemberError)
          }
          await onCreateGroup(title.trim(), memberRefs)
        } else {
          await onCreateChannel(title.trim(), description.trim(), memberRefs)
        }
      }
      resetForm()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : ru.createChatFailed)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal wide" onClick={(e) => e.stopPropagation()} onSubmit={onSubmit}>
        <h2>{ru.newConversation}</h2>
        <div className="type-tabs">
          {(['DIRECT', 'GROUP', 'CHANNEL'] as ChatType[]).map((item) => (
            <button
              key={item}
              type="button"
              className={type === item ? 'tab active' : 'tab'}
              onClick={() => {
                setType(item)
                setError(null)
              }}
            >
              {typeLabel[item]}
            </button>
          ))}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {type === 'DIRECT' ? (
          <>
            <p className="muted">Вставьте userId или имя, затем выберите из списка.</p>
            <UserSearch
              excludeUserId={currentUserId}
              selected={directUser}
              onSelect={setDirectUser}
            />
          </>
        ) : (
          <>
            <label>
              {ru.title}
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
            {type === 'CHANNEL' && (
              <label>
                {ru.description}
                <input value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
            )}
            <UserSearch excludeUserId={currentUserId} onSelect={addMember} />
            {members.length > 0 && (
              <ul className="selected-members">
                {members.map((user) => (
                  <li key={user.id}>
                    <span>
                      <strong>{user.username}</strong>
                      <span className="muted"> {user.id}</span>
                    </span>
                    <button type="button" className="secondary" onClick={() => removeMember(user.id)}>
                      {ru.remove}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted">{type === 'CHANNEL' ? ru.channelHint : ru.groupHint}</p>
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            {ru.cancel}
          </button>
          <button type="submit" disabled={loading}>
            {loading ? ru.creating : ru.create}
          </button>
        </div>
      </form>
    </div>
  )
}
