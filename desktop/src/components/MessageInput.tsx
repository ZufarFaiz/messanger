import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ru } from '../i18n-ru'

interface MessageInputProps {
  disabled?: boolean
  canPost?: boolean
  onSend: (content: string) => Promise<void>
  onSendVoice: (blob: Blob, durationMs: number) => Promise<void>
}

export function MessageInput({ disabled, canPost = true, onSend, onSendVoice }: MessageInputProps) {
  const [content, setContent] = useState('')
  const [sending, setSending] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordError, setRecordError] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedAtRef = useRef<number>(0)

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stream.getTracks().forEach((track) => track.stop())
    }
  }, [])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const value = content.trim()
    if (!value || sending || !canPost) {
      return
    }
    setSending(true)
    try {
      await onSend(value)
      setContent('')
    } finally {
      setSending(false)
    }
  }

  async function toggleRecording() {
    setRecordError(null)
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop()
      setRecording(false)
      return
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setRecordError(ru.micNotSupported)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      startedAtRef.current = Date.now()

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const durationMs = Date.now() - startedAtRef.current
        if (blob.size === 0) {
          setRecordError(ru.emptyRecording)
          return
        }
        setSending(true)
        try {
          await onSendVoice(blob, durationMs)
        } catch (err) {
          setRecordError(err instanceof Error ? err.message : ru.failedSendVoice)
        } finally {
          setSending(false)
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch {
      setRecordError(ru.micDenied)
    }
  }

  if (!canPost) {
    return <div className="message-input readonly">{ru.channelOnlyAdmins}</div>
  }

  return (
    <form className="message-input" onSubmit={onSubmit}>
      {recordError && <div className="error-banner inline input-error">{recordError}</div>}
      <input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={recording ? ru.recording : ru.typeMessage}
        disabled={disabled || sending || recording}
        maxLength={4000}
      />
      <button
        type="button"
        className={recording ? 'record active' : 'record'}
        onClick={() => void toggleRecording()}
        disabled={disabled || sending}
        title={recording ? ru.stop : ru.mic}
      >
        {recording ? ru.stop : ru.mic}
      </button>
      <button type="submit" disabled={disabled || sending || recording || !content.trim()}>
        {ru.send}
      </button>
    </form>
  )
}
