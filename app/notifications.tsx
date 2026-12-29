import { Card, EmptyState, ErrorBanner, layout, ListRow, NotLoaded } from "@/components/ui";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { NotificationItem } from "@/lib/types";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";

export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api<NotificationItem[]>("/api/notifications");
      setItems(Array.isArray(data) ? data : []);
      setLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function open(item: NotificationItem) {
    const unread = items.filter((n) => !n.read).map((n) => n.id);
    if (unread.length > 0) {
      try {
        await api("/api/notifications", {
          method: "PATCH",
          body: JSON.stringify({ ids: unread }),
        });
      } catch {
        // Keep navigation even if mark-read fails.
      }
    }
    if (item.data?.requestId) {
      router.push(`/request/${item.data.requestId}`);
    }
  }

  return (
    <ScrollView
      style={layout.screen}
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
      {loaded ? <ErrorBanner message={error} /> : null}
      {!loaded ? (
        <NotLoaded failed={Boolean(error)} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState title="No notifications" subtitle="New assignments will show up here." />
      ) : (
        <Card>
          {items.map((item, index) => (
            <ListRow
              key={item.id}
              first={index === 0}
              strong={!item.read}
              title={item.title}
              subtitle={`${item.body}\n${formatWhen(item.createdAt)}`}
              accessibilityLabel={`${item.read ? "" : "Unread. "}${item.title}. ${item.body}`}
              onPress={() => open(item)}
              right={item.read ? null : <View style={styles.unread} />}
            />
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  unread: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.rose },
});
