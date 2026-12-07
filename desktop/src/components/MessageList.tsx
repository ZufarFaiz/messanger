import { useEffect, useRef, useState } from 'react'
import { fetchMediaBlobUrl } from '../api/chats'
import { ru } from '../i18n-ru'
import type { Message } from '../types'

interface MessageListProps {
  messages: Message[]
  currentUserId: string
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(ms: number | null) {
  if (!ms || ms <= 0) {
    return ''
  }
  const totalSeconds = Math.round(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function VoicePlayer({ mediaUrl, durationMs }: { mediaUrl: string; durationMs: number | null }) {
  const [src, setSrc] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    void fetchMediaBlobUrl(mediaUrl)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url)
          return
        }
        objectUrl = url
        setSrc(url)
      })
      .catch(() => {
        if (!cancelled) {
          setError(true)
        }
      })
    return () => {
      cancelled = true
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [mediaUrl])

  if (error) {
    return <div className="voice-error">{ru.voiceUnavailable}</div>
  }
  if (!src) {
    return <div className="voice-loading">{ru.loadingVoice}</div>
  }

  return (
    <div className="voice-player">
      <audio controls preload="metadata" src={src} />
      {durationMs ? <span className="muted">{formatDuration(durationMs)}</span> : null}
    </div>
  )
}

export function MessageList({ messages, currentUserId }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  if (messages.length === 0) {
    return <div className="empty-state">{ru.noMessages}</div>
  }

  return (
    <div className="message-list">
      {messages.map((message) => {
        const mine = message.senderId === currentUserId
        return (
          <div key={message.id} className={mine ? 'message mine' : 'message'}>
            {!mine && <div className="message-author">{message.senderUsername}</div>}
            <div className="message-bubble">
              {message.type === 'VOICE' && message.mediaUrl ? (
                <VoicePlayer mediaUrl={message.mediaUrl} durationMs={message.mediaDurationMs} />
              ) : (
                message.content
              )}
            </div>
            <div className="message-time">{formatTime(message.createdAt)}</div>
          </div>
        )
      })}
      <div ref={bottomRef} />
    </div>
  )
}
