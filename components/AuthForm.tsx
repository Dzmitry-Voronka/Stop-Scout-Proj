import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { AuthError } from '@/src/use-cases/AuthError';

// bcrypt ignores everything after the first 72 bytes, so the field does not accept more.
const PASSWORD_MAX_LENGTH = 72;

const GENERIC_ERROR_MESSAGE = 'Coś poszło nie tak. Spróbuj ponownie.';

export type AuthMode = 'login' | 'register';

const TEXTS: Record<AuthMode, { title: string; submit: string; busy: string; switchTo: string }> = {
  login: {
    title: 'Logowanie',
    submit: 'Zaloguj się',
    busy: 'Logowanie…',
    switchTo: 'Nie masz konta? Zarejestruj się',
  },
  register: {
    title: 'Rejestracja',
    submit: 'Zarejestruj się',
    busy: 'Rejestracja…',
    switchTo: 'Masz już konto? Zaloguj się',
  },
};

export interface AuthFormProps {
  // Resolves when it worked. A rejected AuthError is shown to the user as it is.
  onSubmit: (mode: AuthMode, username: string, password: string) => Promise<void>;
}

export default function AuthForm({ onSubmit }: AuthFormProps) {
  const colors = Colors[useColorScheme()];
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const texts = TEXTS[mode];

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(mode, username, password);
      // Success: the password is not kept in the form any longer.
      setPassword('');
    } catch (caught) {
      // What the user typed stays in the fields, so they can correct it. Only our own message is
      // shown: an AuthError carries one, any other error gets a generic text.
      setError(caught instanceof AuthError ? caught.message : GENERIC_ERROR_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setError(null);
  };

  const inputStyle = [styles.input, { backgroundColor: colors.card, color: colors.text }];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.form}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: colors.text }]}>{texts.title}</Text>
      <TextInput
        style={inputStyle}
        value={username}
        onChangeText={setUsername}
        placeholder="Login"
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel="Login"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        editable={!busy}
      />
      <TextInput
        style={inputStyle}
        value={password}
        onChangeText={setPassword}
        placeholder="Hasło"
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel="Hasło"
        secureTextEntry
        maxLength={PASSWORD_MAX_LENGTH}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        textContentType={mode === 'login' ? 'password' : 'newPassword'}
        editable={!busy}
      />
      {error !== null ? (
        <Text style={[styles.error, { color: colors.delayMajor }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Pressable
        style={[styles.submit, { backgroundColor: colors.accent }, busy ? styles.disabled : null]}
        onPress={submit}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={texts.submit}
        accessibilityState={{ disabled: busy, busy }}
      >
        {busy ? (
          <View style={styles.busyRow}>
            <ActivityIndicator color="#fff" />
            <Text style={styles.submitText}>{texts.busy}</Text>
          </View>
        ) : (
          <Text style={styles.submitText}>{texts.submit}</Text>
        )}
      </Pressable>
      <Pressable
        style={styles.switch}
        onPress={switchMode}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={texts.switchTo}
      >
        <Text style={[styles.switchText, { color: colors.tint }]}>{texts.switchTo}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  form: {
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  input: {
    height: 48,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 10,
    fontSize: 16,
  },
  error: {
    fontSize: 14,
    marginBottom: 12,
  },
  submit: {
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  busyRow: {
    // Row on purpose: React Native lays children out in a column by default.
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  switch: {
    minHeight: 44,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchText: {
    fontSize: 15,
  },
});
