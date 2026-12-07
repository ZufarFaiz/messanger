import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { listUsers } from '../api/auth'
import {
  createChannel,
  createDirectChat,
  createGroupChat,
  listChats,
  listMessages,
  sendMessage,
  sendVoiceMessage,
} from '../api/chats'
import { ChatList } from '../components/ChatList'
import { MessageInput } from '../components/MessageInput'
import { MessageList } from '../components/MessageList'
import { NewChatModal } from '../components/NewChatModal'
import { UsersPanel } from '../components/UsersPanel'
import { useAuth } from '../context/AuthContext'
import { useChatSocket } from '../hooks/useChatSocket'
import { ru } from '../i18n/ru'
import type { Chat, MemberRef, Message, PublicUser } from '../types'

type SidebarTab = 'chats' | 'users'

function typeLabel(type: Chat['type']) {
  if (type === 'CHANNEL') return ru.channel
  if (type === 'GROUP') return ru.group
  return ru.direct
}

export function MessengerPage() {
  const { user, logout } = useAuth()
  const [chats, setChats] = useState<Chat[]>([])
  const [users, setUsers] = useState<PublicUser[]>([])
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loadingChats, setLoadingChats] = useState(true)
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('users')
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  const selectedChat = useMemo(
    () => chats.find((chat) => chat.id === selectedChatId) ?? null,
    [chats, selectedChatId],
  )

  const canPost = useMemo(() => {
    if (!user || !selectedChat) {
      return false
    }
    if (selectedChat.type !== 'CHANNEL') {
      return true
    }
    const me = selectedChat.members.find((member) => member.userId === user.userId)
    return me?.role === 'OWNER' || me?.role === 'ADMIN'
  }, [selectedChat, user])

  const loadChats = useCallback(async () => {
    if (!user) {
      return
    }
    setLoadingChats(true)
    setError(null)
    try {
      const data = await listChats()
      setChats(data)
      const isMobile = window.matchMedia('(max-width: 860px)').matches
      setSelectedChatId((current) => current ?? (isMobile ? null : data[0]?.id ?? null))
    } catch (err) {
      setError(err instanceof Error ? err.message : ru.loadChatsFailed)
    } finally {
      setLoadingChats(false)
    }
  }, [user])

  const loadUsers = useCallback(async () => {
    if (!user) {
      return
    }
    setLoadingUsers(true)
    try {
      setUsers(await listUsers(user.userId))
    } catch (err) {
      setError(err instanceof Error ? err.message : ru.loadUsersFailed)
    } finally {
      setLoadingUsers(false)
    }
  }, [user])

  useEffect(() => {
    void loadChats()
    void loadUsers()
  }, [loadChats, loadUsers])

  useEffect(() => {
    if (!user || !selectedChatId) {
      setMessages([])
      return
    }

    let cancelled = false
    setLoadingMessages(true)
    void listMessages(selectedChatId)
      .then((data) => {
        if (!cancelled) {
          setMessages([...data].reverse())
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : ru.loadMessagesFailed)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMessages(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [selectedChatId, user])

  useChatSocket({
    accessToken: user?.accessToken,
    chatId: selectedChatId,
    onMessage: (incoming) => {
      setMessages((current) => {
        if (current.some((message) => message.id === incoming.id)) {
          return current
        }
        return [...current, incoming]
      })
    },
  })

  if (!user) {
    return <Navigate to="/login" replace />
  }

  function appendMessage(message: Message) {
    setMessages((current) => {
      if (current.some((item) => item.id === message.id)) {
        return current
      }
      return [...current, message]
    })
  }

  async function handleSend(content: string) {
    if (!selectedChatId) {
      return
    }
    appendMessage(await sendMessage(selectedChatId, content))
  }

  async function handleSendVoice(blob: Blob, durationMs: number) {
    if (!selectedChatId) {
      return
    }
    appendMessage(await sendVoiceMessage(selectedChatId, blob, durationMs))
  }

  function upsertChat(chat: Chat) {
    setChats((current) => [chat, ...current.filter((item) => item.id !== chat.id)])
    setSelectedChatId(chat.id)
    setSidebarTab('chats')
  }

  async function handleCreateDirect(userId: string, username: string) {
    upsertChat(await createDirectChat(userId, username))
  }

  async function handleOpenUserChat(target: PublicUser) {
    if (!user) {
      return
    }
    const myId = user.userId
    setBusyUserId(target.id)
    setError(null)
    try {
      const existing = chats.find(
        (chat) =>
          chat.type === 'DIRECT' &&
          chat.members.some((member) => member.userId === target.id) &&
          chat.members.some((member) => member.userId === myId),
      )
      if (existing) {
        setSelectedChatId(existing.id)
        setSidebarTab('chats')
        return
      }
      upsertChat(await createDirectChat(target.id, target.username))
    } catch (err) {
      setError(err instanceof Error ? err.message : ru.openChatFailed)
    } finally {
      setBusyUserId(null)
    }
  }

  async function handleCreateGroup(title: string, members: MemberRef[]) {
    upsertChat(await createGroupChat(title, members))
  }

  async function handleCreateChannel(title: string, description: string, members: MemberRef[]) {
    upsertChat(await createChannel(title, description, members))
  }

  const headerTitle = selectedChat
    ? selectedChat.type === 'DIRECT'
      ? selectedChat.members.find((member) => member.userId !== user.userId)?.username ?? ru.chat
      : selectedChat.title ?? ru.chat
    : ru.selectChat

  const headerSubtitle = selectedChat
    ? selectedChat.type === 'CHANNEL'
      ? selectedChat.description || ru.subscribersCount(selectedChat.members.length)
      : selectedChat.type === 'GROUP'
        ? ru.membersCount(selectedChat.members.length)
        : ru.directMessage
    : null

  return (
    <div className={selectedChatId ? 'app-shell chat-open' : 'app-shell'}>
      <aside className="sidebar">
        <div className="sidebar-header">
          <div>
            <strong>{user.username}</strong>
            <div className="muted user-id">{user.userId}</div>
          </div>
          <button type="button" className="secondary" onClick={logout}>
            {ru.logout}
          </button>
        </div>

        <div className="sidebar-tabs">
          <button
            type="button"
            className={sidebarTab === 'users' ? 'tab active' : 'tab'}
            onClick={() => setSidebarTab('users')}
          >
            {ru.users}
          </button>
          <button
            type="button"
            className={sidebarTab === 'chats' ? 'tab active' : 'tab'}
            onClick={() => setSidebarTab('chats')}
          >
            {ru.chats}
          </button>
        </div>

        <div className="sidebar-actions">
          <button type="button" onClick={() => setModalOpen(true)}>
            {ru.newGroupChannel}
          </button>
        </div>

        {sidebarTab === 'users' ? (
          <UsersPanel
            users={users}
            loading={loadingUsers}
            busyUserId={busyUserId}
            onOpenChat={(target) => void handleOpenUserChat(target)}
          />
        ) : loadingChats ? (
          <div className="empty-state">{ru.loadingChats}</div>
        ) : (
          <ChatList
            chats={chats}
            selectedChatId={selectedChatId}
            currentUserId={user.userId}
            onSelect={setSelectedChatId}
          />
        )}
      </aside>

      <main className="chat-panel">
        <header className="chat-header">
          <button
            type="button"
            className="back-btn"
            onClick={() => setSelectedChatId(null)}
            aria-label="Назад"
          >
            ‹
          </button>
          <div className="chat-header-text">
            <h2>{headerTitle}</h2>
            {headerSubtitle && <div className="muted">{headerSubtitle}</div>}
          </div>
          {selectedChat && <span className="type-pill">{typeLabel(selectedChat.type)}</span>}
        </header>
        {error && <div className="error-banner inline">{error}</div>}
        {selectedChatId ? (
          <>
            {loadingMessages ? (
              <div className="empty-state">{ru.loadingMessages}</div>
            ) : (
              <MessageList messages={messages} currentUserId={user.userId} />
            )}
            <MessageInput
              canPost={canPost}
              onSend={handleSend}
              onSendVoice={handleSendVoice}
            />
          </>
        ) : (
          <div className="empty-state large">{ru.pickUser}</div>
        )}
      </main>

      <NewChatModal
        open={modalOpen}
        currentUserId={user.userId}
        onClose={() => setModalOpen(false)}
        onCreateDirect={handleCreateDirect}
        onCreateGroup={handleCreateGroup}
        onCreateChannel={handleCreateChannel}
      />
    </div>
  )
}
