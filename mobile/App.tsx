import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider, useAuth } from './src/context/AuthContext'
import { ChatScreen } from './src/screens/ChatScreen'
import { HomeScreen } from './src/screens/HomeScreen'
import { LoginScreen } from './src/screens/LoginScreen'
import { RegisterScreen } from './src/screens/RegisterScreen'
import { colors } from './src/theme'

function Root() {
  const { user, booting } = useAuth()
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [chat, setChat] = useState<{ id: string; title: string } | null>(null)

  if (booting) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    )
  }

  if (!user) {
    return authMode === 'login' ? (
      <LoginScreen onGoRegister={() => setAuthMode('register')} />
    ) : (
      <RegisterScreen onGoLogin={() => setAuthMode('login')} />
    )
  }

  if (chat) {
    return (
      <ChatScreen
        chatId={chat.id}
        title={chat.title}
        onBack={() => setChat(null)}
      />
    )
  }

  return (
    <HomeScreen onOpenChat={(id, title) => setChat({ id, title })} />
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
})
