import { useAuth } from "@/context/auth";
import { registerForPush } from "@/lib/push";
import * as Notifications from "expo-notifications";
import { useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

/** Registers signed-in reps for push and opens the request when an alert is tapped. Native only. */
export function PushObserver() {
  const { user } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const response = Notifications.useLastNotificationResponse();
  const userId = user?.id;
  const onLogin = segments[0] === "login";

  useEffect(() => {
    if (!userId) return;
    registerForPush();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") registerForPush();
    });
    return () => subscription.remove();
  }, [userId]);

  useEffect(() => {
    // Wait for sign-in; the tapped alert is kept until then.
    if (!response || !userId || onLogin) return;
    Notifications.clearLastNotificationResponse();
    const requestId = response.notification.request.content.data?.requestId;
    if (typeof requestId === "string" && requestId) {
      router.push({ pathname: "/request/[id]", params: { id: requestId } });
    }
  }, [response, userId, onLogin, router]);

  return null;
}
