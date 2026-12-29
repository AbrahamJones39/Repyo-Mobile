import { RequestRow } from "@/components/RequestRow";
import { Card, EmptyState, ErrorBanner, layout, NotLoaded, SectionTitle } from "@/components/ui";
import { useAuth } from "@/context/auth";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import { colors, repStatusLabels, repStatusTones } from "@/lib/theme";
import type { NotificationItem, RequestData, TeamMetrics } from "@/lib/types";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const STATUSES = ["AVAILABLE", "BUSY", "OFF_DUTY", "VACATION"] as const;

export default function DashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [requests, setRequests] = useState<RequestData[]>([]);
  const [status, setStatus] = useState("OFF_DUTY");
  const [onCall, setOnCall] = useState(false);
  const [unread, setUnread] = useState(0);
  const [metrics, setMetrics] = useState<TeamMetrics | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [reqData, profile, notes, teamMetrics] = await Promise.all([
        api<RequestData[]>("/api/requests"),
        api<{ status?: string; onCallEnabled?: boolean } | null>("/api/rep/profile"),
        api<NotificationItem[]>("/api/notifications"),
        api<TeamMetrics>("/api/rep/team-metrics").catch(() => null),
      ]);
      setRequests(Array.isArray(reqData) ? reqData : []);
      if (profile?.status) setStatus(profile.status);
      if (profile?.onCallEnabled != null) setOnCall(profile.onCallEnabled);
      setUnread(notes.filter((n) => !n.read).length);
      setMetrics(teamMetrics);
      setLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 20000);
      return () => clearInterval(timer);
    }, [load])
  );

  async function updateStatus(next: string) {
    try {
      await api("/api/rep/profile", {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      setStatus(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status");
    }
  }

  async function toggleOnCall() {
    try {
      const next = !onCall;
      await api("/api/rep/profile", {
        method: "PATCH",
        body: JSON.stringify({ onCallEnabled: next }),
      });
      setOnCall(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update on-call");
    }
  }

  const mine = requests.filter(
    (r) =>
      ["ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(r.status) ||
      (r.status === "REQUESTING" && r.assignedRep?.id === user?.id)
  );
  const waiting = mine
    .filter(
      (r) =>
        r.status === "REQUESTING" && !r.acknowledgedAt && new Date(r.scheduledAt) > new Date()
    )
    .sort(bySoonest);
  // A single waiting request is already the banner, so don't list it twice.
  const toAnswer = mine
    .filter((r) => r.status === "REQUESTING" && !(waiting.length === 1 && r.id === waiting[0].id))
    .sort(byUrgency);
  const inProgress = mine.filter((r) => r.status !== "REQUESTING").sort(byUrgency);
  const toAssign = requests
    .filter((r) => r.status === "REQUESTING" && r.assignedRep?.id !== user?.id)
    .sort(byUrgency);
  const nothingToDo = mine.length === 0 && toAssign.length === 0;

  return (
    // The padding is outside the scroll area so content never slides under the clock.
    <View style={[layout.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={layout.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <View style={styles.topRow}>
          <Text style={styles.hello} accessibilityRole="header">
            Hi {user?.name?.split(" ")[0] ?? "there"}
          </Text>
          <Bell unread={Math.max(unread, waiting.length)} onPress={() => router.push("/notifications")} />
        </View>

        {loaded ? (
          <>
            <ErrorBanner message={error} />

            {waiting.length > 0 ? (
              <Pressable
                style={styles.waiting}
                accessibilityRole="button"
                onPress={() => router.push(`/request/${waiting[0].id}`)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.waitingTitle}>
                    {waiting.length === 1
                      ? "New request waiting for you"
                      : `${waiting.length} new requests waiting for you`}
                  </Text>
                  <Text style={styles.waitingText}>{waiting[0].facilityName}</Text>
                  <Text style={styles.waitingText}>
                    {[
                      waiting[0].urgency === "ASAP" ? "ASAP" : null,
                      waiting[0].procedureType,
                      formatWhen(waiting[0].scheduledAt),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={colors.white} />
              </Pressable>
            ) : null}

            <Card padded>
              <View style={styles.segments}>
                {STATUSES.map((s) => {
                  const on = status === s;
                  return (
                    <Pressable
                      key={s}
                      onPress={() => updateStatus(s)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={[styles.segment, on && { backgroundColor: repStatusTones[s].bg }]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={[styles.segmentText, on && { color: repStatusTones[s].text }]}
                      >
                        {repStatusLabels[s]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.onCall}>
                <Text style={styles.onCallText}>On call</Text>
                <Switch
                  value={onCall}
                  onValueChange={toggleOnCall}
                  accessibilityLabel="On call"
                  trackColor={{ true: colors.emerald700, false: colors.slate200 }}
                />
              </View>
            </Card>

            <RequestList title="Needs your answer" items={toAnswer} />
            <RequestList title="In progress" items={inProgress} />
            <RequestList title="Waiting for a rep" items={toAssign} />

            {nothingToDo ? (
              <View style={{ marginTop: 16 }}>
                <EmptyState
                  title="You're all caught up"
                  subtitle={
                    status === "AVAILABLE"
                      ? "New requests will show up here."
                      : "Set yourself to Available to get new requests."
                  }
                />
              </View>
            ) : null}

            {metrics && metrics.reportCount > 0 && metrics.totals ? (
              <>
                <SectionTitle title="Your team" note={metrics.reports?.join(", ")} />
                <Card padded style={styles.metrics}>
                  {[
                    ["Reps", metrics.reportCount],
                    ["Available", metrics.totals.available],
                    ["Active", metrics.totals.active],
                    ["Done", metrics.totals.completed],
                    ["Escalated", metrics.totals.escalated],
                  ].map(([label, value]) => (
                    <View key={String(label)} style={styles.metric}>
                      <Text style={styles.metricValue}>{value}</Text>
                      <Text style={styles.metricLabel}>{label}</Text>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}
          </>
        ) : (
          <NotLoaded failed={Boolean(error)} onRetry={load} />
        )}
      </ScrollView>
    </View>
  );
}

function bySoonest(a: RequestData, b: RequestData) {
  return a.scheduledAt.localeCompare(b.scheduledAt);
}

function byUrgency(a: RequestData, b: RequestData) {
  return Number(b.urgency === "ASAP") - Number(a.urgency === "ASAP") || bySoonest(a, b);
}

function RequestList({ title, items }: { title: string; items: RequestData[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <SectionTitle title={title} />
      <Card>
        {items.map((request, index) => (
          <RequestRow key={request.id} request={request} first={index === 0} />
        ))}
      </Card>
    </>
  );
}

/** Turns solid red and rocks when something new arrives. */
function Bell({ unread, onPress }: { unread: number; onPress: () => void }) {
  const swing = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (unread === 0) return;
    const tilt = (toValue: number) =>
      Animated.timing(swing, { toValue, duration: 90, useNativeDriver: true });
    const animation = Animated.loop(
      Animated.sequence([tilt(1), tilt(-1), tilt(1), tilt(-1), tilt(0)]),
      { iterations: 2 }
    );
    animation.start();
    return () => animation.stop();
  }, [unread, swing]);

  const rotate = swing.interpolate({ inputRange: [-1, 1], outputRange: ["-18deg", "18deg"] });

  return (
    <Pressable
      style={[styles.bell, unread > 0 && styles.bellOn]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Ionicons
          name={unread > 0 ? "notifications" : "notifications-outline"}
          size={26}
          color={unread > 0 ? colors.white : colors.slate700}
        />
      </Animated.View>
      {unread > 0 ? (
        <View style={styles.dot}>
          <Text style={styles.dotText}>{unread > 9 ? "9+" : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    paddingLeft: 4,
  },
  hello: { fontSize: 30, fontWeight: "800", letterSpacing: -0.5, color: colors.slate900 },
  bell: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  bellOn: { backgroundColor: colors.rose },
  dot: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.rose,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  dotText: { color: colors.rose, fontSize: 12, fontWeight: "800" },
  waiting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.rose,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  waitingTitle: { color: colors.white, fontSize: 18, fontWeight: "800", marginBottom: 4 },
  waitingText: { marginTop: 2, color: colors.white, fontSize: 15 },
  segments: {
    flexDirection: "row",
    backgroundColor: colors.slate100,
    borderRadius: 12,
    padding: 3,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  segmentText: { fontSize: 14, fontWeight: "600", color: colors.slate600 },
  onCall: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  onCallText: { fontSize: 16, color: colors.slate800 },
  metrics: { flexDirection: "row", justifyContent: "space-between" },
  metric: { alignItems: "center" },
  metricValue: { fontSize: 22, fontWeight: "700", color: colors.slate900 },
  metricLabel: { marginTop: 2, fontSize: 12, color: colors.slate500 },
});
