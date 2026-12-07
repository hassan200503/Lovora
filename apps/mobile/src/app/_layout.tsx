import { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import {
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
  useFonts as useCormorant,
} from "@expo-google-fonts/cormorant-garamond";
import { Fraunces_400Regular_Italic, Fraunces_600SemiBold, useFonts as useFraunces } from "@expo-google-fonts/fraunces";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts as useInter,
} from "@expo-google-fonts/inter";
import { ThemeProvider, useTheme } from "../theme/theme";
import { PrefsProvider, usePrefsState } from "../core/prefs";
import { LockShield } from "../ui/lock";

// Hold the native splash until the four voices are loaded: the first frame
// must already be Lovora, never a system fallback in the wrong typeface.
SplashScreen.preventAutoHideAsync().catch(() => {});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function RootLayout() {
  const [interLoaded] = useInter({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [frauncesLoaded] = useFraunces({ Fraunces_600SemiBold, Fraunces_400Regular_Italic });
  const [luxLoaded] = useCormorant({ CormorantGaramond_500Medium, CormorantGaramond_600SemiBold });
  const prefsState = usePrefsState();

  useEffect(() => {
    if (interLoaded && frauncesLoaded && luxLoaded && prefsState.loaded) SplashScreen.hideAsync().catch(() => {});
  }, [interLoaded, frauncesLoaded, luxLoaded, prefsState.loaded]);

  if (!interLoaded || !frauncesLoaded || !luxLoaded || !prefsState.loaded) return null;

  return (
    <PrefsProvider value={prefsState}>
      {/* The world choice lands before the first frame: the accent is never wrong. */}
      <ThemeProvider world={prefsState.prefs.world ?? undefined}>
        <LockShield>
          <Shell />
        </LockShield>
      </ThemeProvider>
    </PrefsProvider>
  );
}

function Shell() {
  const { palette } = useTheme();
  const router = useRouter();

  // Tapping a message notification lands in the chat.
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(() => {
      router.navigate("/(app)/chat");
    });
    return () => subscription.remove();
  }, [router]);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="(app)" />
      </Stack>
    </>
  );
}
