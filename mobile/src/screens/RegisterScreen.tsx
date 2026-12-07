import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '../context/AuthContext'
import { ru } from '../i18n'
import { colors } from '../theme'

export function RegisterScreen({ onGoLogin }: { onGoLogin: () => void }) {
  const { register } = useAuth()
  const insets = useSafeAreaInsets()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onRegister() {
    if (!username.trim() || !email.trim() || password.length < 8) {
      setError('Заполните все поля. Пароль от 8 символов.')
      return
    }
    setError(null)
    setLoading(true)
    try {
      await register(username.trim(), email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка регистрации')
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 36, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={onGoLogin} hitSlop={12} style={styles.back}>
          <Text style={styles.backText}>← Назад</Text>
        </Pressable>
        <Text style={styles.title}>{ru.register}</Text>
        <Text style={styles.muted}>Создайте аккаунт и сразу войдите</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.label}>{ru.username}</Text>
        <TextInput
          style={styles.input}
          placeholder="username"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          value={username}
          onChangeText={setUsername}
        />
        <Text style={styles.label}>{ru.email}</Text>
        <TextInput
          style={styles.input}
          placeholder="you@mail.com"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Text style={styles.label}>{ru.password}</Text>
        <TextInput
          style={styles.input}
          placeholder="минимум 8 символов"
          placeholderTextColor={colors.muted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => void onRegister()}
        />
        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={() => void onRegister()}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Создать аккаунт</Text>}
        </Pressable>
        <Pressable onPress={onGoLogin} hitSlop={12} style={styles.linkWrap}>
          <Text style={styles.link}>Уже есть аккаунт? <Text style={styles.linkStrong}>{ru.signIn}</Text></Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 24, gap: 10, flexGrow: 1 },
  back: { marginBottom: 8 },
  backText: { color: colors.primaryHover, fontSize: 16, fontWeight: '600' },
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 15, marginBottom: 8 },
  label: { color: colors.muted, fontSize: 13, marginTop: 6 },
  error: {
    color: colors.errorText,
    backgroundColor: colors.errorBg,
    padding: 12,
    borderRadius: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.text,
    backgroundColor: colors.card,
    fontSize: 16,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  linkWrap: { paddingVertical: 16, alignItems: 'center' },
  link: { color: colors.muted, fontSize: 15 },
  linkStrong: { color: colors.primaryHover, fontWeight: '700' },
})
