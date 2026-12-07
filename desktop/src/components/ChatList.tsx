import { ru } from '../i18n-ru'
import type { Chat } from '../types'

interface ChatListProps {
  chats: Chat[]
  selectedChatId: string | null
  currentUserId: string
  onSelect: (chatId: string) => void
}

function chatTitle(chat: Chat, currentUserId: string) {
  if ((chat.type === 'GROUP' || chat.type === 'CHANNEL') && chat.title) {
    return chat.title
  }
  const other = chat.members.find((member) => member.userId !== currentUserId)
  return other?.username ?? ru.chat
}

function chatSubtitle(chat: Chat) {
  if (chat.type === 'CHANNEL') {
    return `${ru.channel} · ${ru.subscribersCount(chat.members.length)}`
  }
  if (chat.type === 'GROUP') {
    return `${ru.group} · ${ru.membersCount(chat.members.length)}`
  }
  return ru.directMessage
}

function typeBadge(chat: Chat, currentUserId: string) {
  if (chat.type === 'CHANNEL') return 'КН'
  if (chat.type === 'GROUP') return 'ГР'
  return chatTitle(chat, currentUserId).slice(0, 1).toUpperCase() || 'Л'
}

export function ChatList({ chats, selectedChatId, currentUserId, onSelect }: ChatListProps) {
  if (chats.length === 0) {
    return <div className="empty-state">{ru.noChats}</div>
  }

  return (
    <ul className="chat-list">
      {chats.map((chat) => (
        <li key={chat.id}>
          <button
            type="button"
            className={chat.id === selectedChatId ? 'chat-item active' : 'chat-item'}
            onClick={() => onSelect(chat.id)}
          >
            <span className={`avatar type-${chat.type.toLowerCase()}`}>
              {typeBadge(chat, currentUserId)}
            </span>
            <span className="chat-item-text">
              <strong>{chatTitle(chat, currentUserId)}</strong>
              <span className="muted">{chatSubtitle(chat)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
