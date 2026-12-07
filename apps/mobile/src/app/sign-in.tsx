import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  LovoraApiError,
  LovoraNetworkError,
  LovoraUnauthorizedError,
} from "@lovora/api-client";
import { API_URL, client } from "../core/client";
import { saveSession } from "../core/secure-session";
import { useTheme } from "../theme/theme";
import { space } from "../theme/tokens";
import { Button } from "../ui/button";
import { Field } from "../ui/field";
import { Text } from "../ui/text";
import { Wordmark } from "../ui/wordmark";

/**
 * Sign-in. The same authenticate() the web form calls, rate limits included:
 * the error copy stays human and never reveals which half was wrong.
 */
export default function SignIn() {
  const { palette } = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    const clean = email.trim();
    if (!clean || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const session = await client.auth.signIn({ email: clean, password });
      await saveSession(session);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace("/(app)/home");
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={[styles.flex, { backgroundColor: palette.bg }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Wordmark size="pageTitle" />
          <Text variant="display" family="display" color="ink" style={styles.title}>
            Welcome back
          </Text>
          <Text variant="body" color="muted" align="center">
            Your space, just for two.
          </Text>
        </View>

        <View style={styles.form}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoComplete="email"
            inputMode="email"
            textContentType="emailAddress"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => {}}
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secure
            autoComplete="password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />

          {error ? <Text variant="small" color="danger">{error}</Text> : null}

          <Button label="Enter Lovora" tone="gold" block busy={busy} onPress={() => void submit()} />

          <Text variant="small" color="muted" align="center">
            New here? Lovora lives on the web first —{" "}
            <Text variant="small" color="link" onPress={() => void Linking.openURL(API_URL)}>
              create your space there
            </Text>
            , then sign in here.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function message(err: unknown): string {
  if (err instanceof LovoraUnauthorizedError) return "That email and password don't match.";
  if (err instanceof LovoraNetworkError) return "You appear to be offline.";
  if (err instanceof LovoraApiError) return err.serverMessage ?? "Sign-in failed. Try again.";
  return "Sign-in failed. Try again.";
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: space[6],
    gap: space[6],
  },
  hero: { alignItems: "center", gap: space[2] },
  title: { marginTop: space[2] },
  form: { gap: space[4] },
});
