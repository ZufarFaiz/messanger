import { Audio } from 'expo-av'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Client } from '@stomp/stompjs'
import { listMessages, sendMessage, sendVoiceMessage } from '../api/chats'
import { WS_BASE } from '../config'
import { useAuth } from '../context/AuthContext'
import { colors } from '../theme'
import type { Message } from '../types'

require('text-encoding')

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

export function ChatScreen({
  chatId,
  title,
  onBack,
}: {
  chatId: string
  title: string
  onBack: () => void
}) {
  const { user } = useAuth()
  const insets = useSafeAreaInsets()
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recordingRef = useRef<Audio.Recording | null>(null)
  const startedAt = useRef(0)
  const inverted = useMemo(() => [...messages].reverse(), [messages])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void listMessages(chatId)
      .then((data) => {
        if (!cancelled) setMessages([...data].reverse())
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [chatId])

  useEffect(() => {
    if (!user?.accessToken) return
    const client = new Client({
      brokerURL: `${WS_BASE}/ws`,
      connectHeaders: { Authorization: `Bearer ${user.accessToken}` },
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      reconnectDelay: 3000,
      onConnect: () => {
        client.subscribe(`/topic/chats.${chatId}`, (frame) => {
          const incoming = JSON.parse(frame.body) as Message
          setMessages((current) => (current.some((m) => m.id === incoming.id) ? current : [...current, incoming]))
        })
      },
    })
    client.activate()
    return () => {
      void client.deactivate()
    }
  }, [chatId, user?.accessToken])

  async function onSend() {
    const value = text.trim()
    if (!value || sending) return
    setSending(true)
    try {
      const message = await sendMessage(chatId, value)
      setMessages((current) => (current.some((m) => m.id === message.id) ? current : [...current, message]))
      setText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка отправки')
    } finally {
      setSending(false)
    }
  }

  async function toggleRecord() {
    setError(null)
    if (recording && recordingRef.current) {
      setRecording(false)
      await recordingRef.current.stopAndUnloadAsync()
      const uri = recordingRef.current.getURI()
      const durationMs = Date.now() - startedAt.current
      recordingRef.current = null
      if (!uri) return
      setSending(true)
      try {
        const message = await sendVoiceMessage(chatId, uri, durationMs)
        setMessages((current) => (current.some((m) => m.id === message.id) ? current : [...current, message]))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Ошибка голосового')
      } finally {
        setSending(false)
      }
      return
    }

    const permission = await Audio.requestPermissionsAsync()
    if (!permission.granted) {
      setError('Нет доступа к микрофону')
      return
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true })
    const rec = new Audio.Recording()
    await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY)
    await rec.startAsync()
    recordingRef.current = rec
    startedAt.current = Date.now()
    setRecording(true)
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
        </View>
        <View style={styles.backBtn} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          inverted
          data={inverted}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.empty}>Нет сообщений.{'\n'}Напишите первым.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.senderId === user?.userId
            const voice = item.type === 'VOICE'
            return (
              <View style={[styles.bubbleRow, mine ? styles.alignEnd : styles.alignStart]}>
                <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                  {!mine ? <Text style={styles.author}>{item.senderUsername}</Text> : null}
                  <Text style={styles.bubbleText}>
                    {voice
                      ? `Голосовое${item.mediaDurationMs ? ` · ${Math.max(1, Math.round(item.mediaDurationMs / 1000))} с` : ''}`
                      : item.content}
                  </Text>
                  <Text style={styles.time}>{formatTime(item.createdAt)}</Text>
                </View>
              </View>
            )
          }}
        />
      )}

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={recording ? 'Идёт запись…' : 'Сообщение'}
          placeholderTextColor={colors.muted}
          editable={!recording && !sending}
          multiline
          maxLength={4000}
        />
        <Pressable
          style={[styles.iconBtn, recording && styles.iconBtnRec]}
          onPress={() => void toggleRecord()}
          disabled={sending}
        >
          <Text style={styles.iconBtnText}>{recording ? '■' : '🎙'}</Text>
        </Pressable>
        <Pressable
          style={[styles.sendBtn, (!text.trim() || sending || recording) && styles.sendBtnOff]}
          onPress={() => void onSend()}
          disabled={sending || recording || !text.trim()}
        >
          {sending ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sendText}>➤</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backText: { color: colors.primaryHover, fontSize: 32, lineHeight: 34, fontWeight: '300' },
  headerCenter: { flex: 1, alignItems: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  error: { color: colors.errorText, padding: 8, textAlign: 'center' },
  list: { paddingHorizontal: 12, paddingVertical: 10 },
  emptyWrap: { transform: [{ scaleY: -1 }], paddingVertical: 40 },
  empty: { color: colors.muted, textAlign: 'center', lineHeight: 22 },
  bubbleRow: { marginVertical: 4, maxWidth: '82%' },
  alignEnd: { alignSelf: 'flex-end' },
  alignStart: { alignSelf: 'flex-start' },
  bubble: { borderRadius: 18, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6 },
  mine: { backgroundColor: colors.mine, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.theirs, borderBottomLeftRadius: 6 },
  author: { color: colors.primaryHover, fontSize: 12, fontWeight: '700', marginBottom: 2 },
  bubbleText: { color: colors.text, fontSize: 16, lineHeight: 22 },
  time: { color: colors.muted, fontSize: 11, alignSelf: 'flex-end', marginTop: 4 },
  composer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    color: colors.text,
    backgroundColor: colors.bg,
    fontSize: 16,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnRec: { backgroundColor: colors.danger },
  iconBtnText: { fontSize: 18, color: '#fff' },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnOff: { opacity: 0.45 },
  sendText: { color: '#fff', fontSize: 18, fontWeight: '700' },
})
