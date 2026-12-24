import { api } from "@/lib/api";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const PUSH_TOKEN_PATH = "/api/mobile/push-token";
const SIGN_OUT_TIMEOUT_MS = 3000;

let registered = false;
let pushToken: string | null = null;
// Bumped on sign-out so a registration still in flight can't mark itself done.
let generation = 0;

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Ask for permission and send this device's push token to the server. Never throws. */
export async function registerForPush() {
  if (Platform.OS === "web" || registered) return;
  const current = generation;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Requests",
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted || current !== generation) return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (current !== generation) return;
    pushToken = token;

    await api(PUSH_TOKEN_PATH, {
      method: "POST",
      body: JSON.stringify({ token, platform: Platform.OS }),
    });
    if (current === generation) registered = true;
  } catch (err) {
    // Push is optional; this is retried the next time the app is opened.
    if (__DEV__) console.log("Push registration failed", err);
  }
}

/** Stop alerts for this device. Call while the session token is still stored. */
export async function unregisterFromPush() {
  if (Platform.OS === "web") return;
  generation += 1;
  registered = false;
  const token = pushToken;
  pushToken = null;

  const work = Promise.allSettled([
    // Works offline, so a signed-out phone stops getting alerts either way.
    Notifications.unregisterForNotificationsAsync(),
    token
      ? api(PUSH_TOKEN_PATH, { method: "DELETE", body: JSON.stringify({ token }) })
      : Promise.resolve(),
  ]);
  await Promise.race([
    work,
    new Promise((resolve) => setTimeout(resolve, SIGN_OUT_TIMEOUT_MS)),
  ]);
}
