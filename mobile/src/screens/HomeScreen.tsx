import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { listUsers } from '../api/auth'
import { createDirectChat, listChats } from '../api/chats'
import { useAuth } from '../context/AuthContext'
import { ru } from '../i18n'
import { colors } from '../theme'
import type { Chat, PublicUser } from '../types'

function avatarColor(name: string) {
  const palette = ['#6c8cff', '#3ecf8e', '#ffb347', '#9b7bff', '#ff6b81']
  let hash = 0
  for (let i = 0; i < name.length; i += 1) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return palette[Math.abs(hash) % palette.length]
}

export function HomeScreen({
  onOpenChat,
}: {
  onOpenChat: (chatId: string, title: string) => void
}) {
  const { user, logout } = useAuth()
  const insets = useSafeAreaInsets()
  const [tab, setTab] = useState<'chats' | 'users'>('chats')
  const [users, setUsers] = useState<PublicUser[]>([])
  const [chats, setChats] = useState<Chat[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const reload = useCallback(async (silent = false) => {
    if (!user) return
    if (!silent) setLoading(true)
    setError(null)
    try {
      const [u, c] = await Promise.all([listUsers(user.userId), listChats()])
      setUsers(u)
      setChats(c)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [user])

  useEffect(() => {
    void reload()
  }, [reload])

  async function openUser(target: PublicUser) {
    if (!user) return
    setBusyId(target.id)
    try {
      const existing = chats.find(
        (chat) =>
          chat.type === 'DIRECT' &&
          chat.members.some((m) => m.userId === target.id) &&
          chat.members.some((m) => m.userId === user.userId),
      )
      if (existing) {
        onOpenChat(existing.id, target.username)
        return
      }
      const chat = await createDirectChat(target.id, target.username)
      setChats((prev) => [chat, ...prev.filter((c) => c.id !== chat.id)])
      onOpenChat(chat.id, target.username)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось открыть чат')
    } finally {
      setBusyId(null)
    }
  }

  function chatTitle(chat: Chat) {
    if (chat.title) return chat.title
    return chat.members.find((m) => m.userId !== user?.userId)?.username ?? 'Чат'
  }

  function chatMeta(chat: Chat) {
    if (chat.type === 'CHANNEL') return `Канал · ${chat.members.length}`
    if (chat.type === 'GROUP') return `Группа · ${chat.members.length}`
    return 'Личные сообщения'
  }

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true)
        void reload(true)
      }}
      tintColor={colors.primary}
    />
  )

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.me}>
          <View style={[styles.avatar, { backgroundColor: avatarColor(user?.username ?? 'U') }]}>
            <Text style={styles.avatarText}>{(user?.username ?? 'U').slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>{user?.username}</Text>
            <Text style={styles.online}>онлайн</Text>
          </View>
        </View>
        <Pressable onPress={() => void logout()} hitSlop={10} style={styles.logoutBtn}>
          <Text style={styles.logout}>{ru.logout}</Text>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        <Pressable
          style={[styles.tab, tab === 'chats' && styles.tabActive]}
          onPress={() => setTab('chats')}
        >
          <Text style={[styles.tabText, tab === 'chats' && styles.tabTextActive]}>{ru.chats}</Text>
        </Pressable>
        <Pressable
          style={[styles.tab, tab === 'users' && styles.tabActive]}
          onPress={() => setTab('users')}
        >
          <Text style={[styles.tabText, tab === 'users' && styles.tabTextActive]}>{ru.users}</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : tab === 'users' ? (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          refreshControl={refreshControl}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          ListEmptyComponent={<Text style={styles.empty}>{ru.emptyUsers}</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => void openUser(item)}
              disabled={busyId === item.id}
            >
              <View style={[styles.avatarLg, { backgroundColor: avatarColor(item.username) }]}>
                <Text style={styles.avatarText}>{item.username.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle}>{item.username}</Text>
                <Text style={styles.muted}>{busyId === item.id ? 'Открытие…' : 'Нажмите, чтобы написать'}</Text>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          refreshControl={refreshControl}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          ListEmptyComponent={<Text style={styles.empty}>Чатов пока нет.{'\n'}Откройте вкладку «Пользователи».</Text>}
          renderItem={({ item }) => {
            const title = chatTitle(item)
            return (
              <Pressable
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                onPress={() => onOpenChat(item.id, title)}
              >
                <View style={[styles.avatarLg, { backgroundColor: avatarColor(title) }]}>
                  <Text style={styles.avatarText}>{title.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>{title}</Text>
                  <Text style={styles.muted}>{chatMeta(item)}</Text>
                </View>
              </Pressable>
            )
          }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, marginRight: 12 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  online: { color: '#3ecf8e', fontSize: 13, marginTop: 1 },
  logoutBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  logout: { color: colors.primaryHover, fontWeight: '700' },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 4,
  },
  tab: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.muted, fontWeight: '700' },
  tabTextActive: { color: '#fff' },
  error: { color: colors.errorText, marginHorizontal: 16, marginBottom: 8 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 48, lineHeight: 22, paddingHorizontal: 24 },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center' },
  rowPressed: { backgroundColor: colors.soft },
  rowBody: { flex: 1, minWidth: 0 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 76 },
  avatar: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarLg: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  rowTitle: { color: colors.text, fontWeight: '700', fontSize: 16 },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2 },
})
