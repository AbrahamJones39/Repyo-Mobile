import { PushObserver } from "@/components/PushObserver";
import { EmptyState, PrimaryButton } from "@/components/ui";
import { AuthProvider, useAuth } from "@/context/auth";
import { colors } from "@/lib/theme";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

function Gate({ children }: { children: React.ReactNode }) {
  const { user, ready, unreachable, refresh, logout } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const needsConnection = !user && unreachable;
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready || needsConnection) return;
    const inAuth = segments[0] === "login";
    if (!user && !inAuth) {
      router.replace("/login");
    } else if (user && inAuth) {
      router.replace("/(tabs)");
    }
  }, [ready, needsConnection, user, segments, router]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.white }}>
        <ActivityIndicator color={colors.rose} />
      </View>
    );
  }

  // Signed in, but with no saved profile yet (first launch after updating).
  if (needsConnection) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: colors.white }}>
        <EmptyState
          title="Can't reach GoRepYo"
          subtitle="You're still signed in. Check your connection and try again."
        />
        <PrimaryButton
          title="Try again"
          loading={retrying}
          onPress={async () => {
            setRetrying(true);
            await refresh().catch(() => {});
            setRetrying(false);
          }}
        />
        <PrimaryButton title="Sign out" variant="ghost" onPress={logout} />
      </View>
    );
  }

  return (
    <>
      {children}
      {Platform.OS !== "web" ? <PushObserver /> : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Gate>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTintColor: colors.rose,
            headerTitleStyle: { color: colors.slate900, fontWeight: "700" },
            headerStyle: { backgroundColor: colors.page },
            headerBackButtonDisplayMode: "minimal",
            contentStyle: { backgroundColor: colors.page },
          }}
        >
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="request/[id]" options={{ title: "Request" }} />
          <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        </Stack>
      </Gate>
    </AuthProvider>
  );
}
