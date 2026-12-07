import { useEffect } from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { registerPushDevice } from "../../core/push";
import { startPulse } from "../../core/pulse";
import { useTheme } from "../../theme/theme";
import { fonts } from "../../theme/tokens";

/**
 * The signed-in shell: two rooms, Together and Chat. The tab bar is the
 * native one, tinted from the theme; push registers once per visit (the
 * registration itself is an idempotent upsert, best-effort by design) and
 * the presence heartbeat runs while the shell is alive.
 */
/** The tab bar hands us a broad ColorValue; Ionicons wants a string. */
function tint(color: string | number | object | null | undefined): string | undefined {
  return typeof color === "string" ? color : undefined;
}

export default function AppLayout() {
  const { palette } = useTheme();

  useEffect(() => {
    void registerPushDevice();
    return startPulse();
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: { backgroundColor: palette.bg, borderTopColor: palette.line },
        tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Together",
          tabBarIcon: ({ color, size }) => <Ionicons name="heart" color={tint(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles" color={tint(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" color={tint(color)} size={size} />,
        }}
      />
      {/* The room is a place you enter from Together, not a destination. */}
      <Tabs.Screen name="room" options={{ href: null }} />
      {/* The gallery is entered from Together as well. */}
      <Tabs.Screen name="gallery" options={{ href: null }} />
    </Tabs>
  );
}
