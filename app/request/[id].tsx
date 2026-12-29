import {
  Card,
  ErrorBanner,
  InfoRow,
  layout,
  PrimaryButton,
  SectionTitle,
  StatusBadge,
  TextField,
  UrgencyBadge,
  type IconName,
} from "@/components/ui";
import { useAuth } from "@/context/auth";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import { getCoords } from "@/lib/location";
import { colors } from "@/lib/theme";
import type { ForwardTarget, RequestData, RequestReply } from "@/lib/types";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [request, setRequest] = useState<RequestData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [forwardOpen, setForwardOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError("");
    try {
      const data = await api<RequestData>(`/api/requests/${id}`);
      setRequest(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open request");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(body: Record<string, unknown>) {
    if (!id) return;
    setActing(true);
    setError("");
    try {
      await api(`/api/requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActing(false);
    }
  }

  async function actWithLocation(status: "EN_ROUTE" | "ARRIVED") {
    setActing(true);
    // A slightly old position is fine for an ETA, but not for an arrival.
    const coords = await getCoords({ allowLastKnown: status === "EN_ROUTE" });
    await act({ status, ...coords });
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.rose} />
      </View>
    );
  }

  if (!request) {
    return (
      <View style={styles.center}>
        <ErrorBanner message={error || "Request not found"} />
      </View>
    );
  }

  const assignedToMe = request.assignedRep?.id === user?.id;
  const needsOpen =
    assignedToMe &&
    !request.acknowledgedAt &&
    ["REQUESTING", "ACCEPTED"].includes(request.status);
  const canRespond =
    assignedToMe && request.status === "REQUESTING" && Boolean(request.acknowledgedAt);
  const canForward =
    assignedToMe &&
    Boolean(request.acknowledgedAt) &&
    ["REQUESTING", "ACCEPTED"].includes(request.status);

  // Before it is acknowledged the server sends a placeholder instead of the note.
  const notes = request.notes?.startsWith("[Open request") ? null : request.notes;
  // Saved addresses often repeat the city and ZIP.
  const address = [...new Set((request.facilityAddr ?? "").split(", "))].join(", ");
  const requester = request.requesterName ?? request.provider?.name;
  const patient = rows([
    ["Name", request.patientName],
    ["Room", request.patientRoom],
  ]);
  const device = rows([
    ["Manufacturer", request.deviceManufacturer],
    ["Device", request.deviceName],
    ["Serial", request.deviceSerial],
  ]);
  const details = rows([
    ["Department", request.department],
    ["Physician", request.physicianName],
    ["Requested by", requester],
    ["Provider", request.provider?.name === requester ? null : request.provider?.name],
    ["Company", request.company?.name],
  ]);
  const canAssign = !assignedToMe && request.status === "REQUESTING";
  const next =
    assignedToMe && request.status === "ACCEPTED" && request.acknowledgedAt
      ? { title: "Mark en route", onPress: () => actWithLocation("EN_ROUTE") }
      : assignedToMe && request.status === "EN_ROUTE"
        ? { title: "Mark arrived", onPress: () => actWithLocation("ARRIVED") }
        : assignedToMe && request.status === "ARRIVED"
          ? { title: "Complete request", onPress: () => act({ status: "COMPLETED" }) }
          : null;
  const hasActions = needsOpen || canRespond || canForward || canAssign || next != null;

  return (
    <View style={layout.screen}>
      <ScrollView
        contentContainerStyle={layout.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Card padded>
          <View style={styles.badges}>
            <StatusBadge status={request.status} />
            {request.urgency !== "SCHEDULED" ? <UrgencyBadge urgency={request.urgency} /> : null}
          </View>
          <Text style={styles.facility}>{request.facilityName}</Text>
          <Text style={styles.summary}>
            {[request.procedureType, formatWhen(request.scheduledAt)].filter(Boolean).join(" · ")}
          </Text>
          {request.status === "EN_ROUTE" && request.etaMinutes != null ? (
            <Text style={styles.eta}>ETA {request.etaMinutes} minutes</Text>
          ) : null}
          {address ? <Text style={styles.address}>{address}</Text> : null}
          <View style={styles.quickRow}>
            {request.facilityAddr ? (
              <QuickAction
                icon="navigate"
                title="Directions"
                onPress={() =>
                  Linking.openURL(
                    `https://maps.apple.com/?q=${encodeURIComponent(request.facilityAddr ?? "")}`
                  )
                }
              />
            ) : null}
            {request.provider?.phone ? (
              <QuickAction
                icon="call"
                title="Call provider"
                onPress={() => Linking.openURL(`tel:${request.provider?.phone}`)}
              />
            ) : null}
            {request.assignedRep?.phone && !assignedToMe ? (
              <QuickAction
                icon="call"
                title={`Call ${request.assignedRep.name}`}
                onPress={() => Linking.openURL(`tel:${request.assignedRep?.phone}`)}
              />
            ) : null}
          </View>
        </Card>

        {needsOpen ? (
          <Text style={styles.hint}>
            Acknowledge to see the full details and stop the reminders. You can still decline after.
          </Text>
        ) : null}

        {notes ? (
          <>
            <SectionTitle title="From the provider" />
            <Card padded>
              <Text style={styles.body}>{notes}</Text>
            </Card>
          </>
        ) : null}
        <InfoSection title="Patient" items={patient} />
        <InfoSection title="Device" items={device} />
        <InfoSection title="Details" items={details} />

        <NotesThread
          requestId={request.id}
          replies={request.replies ?? []}
          currentUserId={user?.id}
          onPosted={(reply) =>
            setRequest((prev) =>
              prev ? { ...prev, replies: [...(prev.replies ?? []), reply] } : prev
            )
          }
        />

        <AssignSheet
          visible={assignOpen}
          requestId={request.id}
          onClose={() => setAssignOpen(false)}
          onSuccess={() => {
            setAssignOpen(false);
            load();
          }}
        />

        <ForwardSheet
          visible={forwardOpen}
          requestId={request.id}
          onClose={() => setForwardOpen(false)}
          onSuccess={() => {
            setForwardOpen(false);
            load();
            router.back();
          }}
        />
      </ScrollView>

      {hasActions || error ? (
        <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <ErrorBanner message={error} />
          {needsOpen ? (
            <PrimaryButton
              title="Open & acknowledge"
              onPress={() => act({ action: "ACKNOWLEDGE" })}
              loading={acting}
            />
          ) : null}
          {canRespond ? (
            <PrimaryButton
              title="Accept"
              onPress={() => act({ status: "ACCEPTED" })}
              loading={acting}
            />
          ) : null}
          {next ? <PrimaryButton title={next.title} onPress={next.onPress} loading={acting} /> : null}
          {canAssign ? (
            <PrimaryButton title="Assign a rep" onPress={() => setAssignOpen(true)} />
          ) : null}
          {canRespond || canForward ? (
            <View style={styles.secondary}>
              {canRespond ? (
                <PrimaryButton
                  title="Decline"
                  variant="outline"
                  onPress={() => act({ action: "DECLINE" })}
                  disabled={acting}
                  style={{ flex: 1 }}
                />
              ) : null}
              {canForward ? (
                <PrimaryButton
                  title="Forward"
                  variant="outline"
                  onPress={() => setForwardOpen(true)}
                  disabled={acting}
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function rows(items: [string, string | null | undefined][]) {
  return items.filter((item): item is [string, string] => Boolean(item[1]));
}

function InfoSection({ title, items }: { title: string; items: [string, string][] }) {
  if (items.length === 0) return null;
  return (
    <>
      <SectionTitle title={title} />
      <Card>
        {items.map(([label, value], index) => (
          <InfoRow key={label} label={label} value={value} first={index === 0} />
        ))}
      </Card>
    </>
  );
}

function QuickAction({
  icon,
  title,
  onPress,
}: {
  icon: IconName;
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.quick}>
      <Ionicons name={icon} size={17} color={colors.slate700} />
      <Text style={styles.quickText} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

function NotesThread({
  requestId,
  replies,
  currentUserId,
  onPosted,
}: {
  requestId: string;
  replies: RequestReply[];
  currentUserId?: string;
  onPosted: (reply: RequestReply) => void;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? replies : replies.slice(-3);

  async function send() {
    if (!draft.trim()) return;
    setSending(true);
    setError("");
    try {
      const reply = await api<RequestReply>(`/api/requests/${requestId}/replies`, {
        method: "POST",
        body: JSON.stringify({ body: draft.trim() }),
      });
      setDraft("");
      onPosted(reply);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send note");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <SectionTitle
        title={replies.length ? `Messages (${replies.length})` : "Messages"}
        note="For scheduling only. Leave out patient details."
      />
      <Card padded style={{ gap: 10 }}>
        <ErrorBanner message={error} />
        {replies.length > 3 && !showAll ? (
          <Pressable onPress={() => setShowAll(true)} accessibilityRole="button">
            <Text style={styles.link}>Show {replies.length - 3} earlier</Text>
          </Pressable>
        ) : null}
        {visible.map((reply) => (
          <View
            key={reply.id}
            style={[styles.reply, reply.author.id === currentUserId && styles.replyMine]}
          >
            <Text style={styles.body}>{reply.body}</Text>
            <Text style={styles.replyMeta}>
              {reply.author.id === currentUserId ? "You" : reply.author.name} ·{" "}
              {formatWhen(reply.createdAt)}
            </Text>
          </View>
        ))}
        <View style={styles.compose}>
          <TextField
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a message"
            maxLength={400}
            style={{ flex: 1 }}
          />
          <Pressable
            onPress={send}
            disabled={sending || !draft.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={[styles.send, (sending || !draft.trim()) && { opacity: 0.35 }]}
          >
            {sending ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Ionicons name="arrow-up" size={22} color={colors.white} />
            )}
          </Pressable>
        </View>
      </Card>
    </>
  );
}

function AssignSheet({
  visible,
  requestId,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  requestId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [reps, setReps] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    api<{ id: string; name: string }[]>("/api/company/reps")
      .then((data) => setReps(Array.isArray(data) ? data : []))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load reps"));
  }, [visible]);

  async function submit() {
    if (!selectedId) return;
    setLoading(true);
    setError("");
    try {
      await api(`/api/requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({ repId: selectedId }),
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assign failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalBackdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Assign a rep</Text>
          <ErrorBanner message={error} />
          <ScrollView style={{ maxHeight: 280 }}>
            {reps.map((rep) => (
              <Pressable
                key={rep.id}
                onPress={() => setSelectedId(rep.id)}
                style={[styles.target, selectedId === rep.id && styles.targetOn]}
              >
                <Text style={[styles.targetName, selectedId === rep.id && styles.targetTextOn]}>
                  {rep.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <PrimaryButton title="Assign" onPress={submit} loading={loading} disabled={!selectedId} />
          <PrimaryButton title="Cancel" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function ForwardSheet({
  visible,
  requestId,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  requestId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [targets, setTargets] = useState<ForwardTarget[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | undefined>();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError("");
    api<{ reps: ForwardTarget[]; managers: ForwardTarget[]; teams: { members: ForwardTarget[] }[] }>(
      `/api/requests/${requestId}/forward-targets`
    )
      .then((data) => {
        const fromTeams = data.teams?.flatMap((t) => t.members) ?? [];
        const all = [...(data.reps ?? []), ...(data.managers ?? []), ...fromTeams];
        const unique = new Map(all.map((t) => [t.id, t]));
        setTargets([...unique.values()]);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load targets");
      });
  }, [visible, requestId]);

  async function submit() {
    if (!selectedId) return;
    setLoading(true);
    setError("");
    try {
      await api(`/api/requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "FORWARD",
          forwardedToId: selectedId,
          reason: reason.trim() || undefined,
          targetTeamId: selectedTeamId,
        }),
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Forward failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalBackdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Forward request</Text>
          <ErrorBanner message={error} />
          <ScrollView style={{ maxHeight: 280 }}>
            {targets.map((target) => (
              <Pressable
                key={target.id}
                onPress={() => {
                  setSelectedId(target.id);
                  setSelectedTeamId(target.teamId);
                }}
                style={[styles.target, selectedId === target.id && styles.targetOn]}
              >
                <Text style={[styles.targetName, selectedId === target.id && styles.targetTextOn]}>
                  {target.name}
                </Text>
                <Text style={[styles.targetMeta, selectedId === target.id && styles.targetTextOn]}>
                  {target.statusLabel}
                  {target.onCall ? " · On call" : ""}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <TextField
            value={reason}
            onChangeText={setReason}
            placeholder="Optional reason"
          />
          <PrimaryButton title="Forward" onPress={submit} loading={loading} disabled={!selectedId} />
          <PrimaryButton title="Cancel" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  badges: { flexDirection: "row", gap: 8, marginBottom: 12 },
  facility: { fontSize: 24, fontWeight: "800", letterSpacing: -0.4, color: colors.slate900 },
  summary: { marginTop: 6, fontSize: 16, color: colors.slate700 },
  eta: { marginTop: 6, fontSize: 16, color: colors.purple700, fontWeight: "700" },
  address: { marginTop: 6, fontSize: 15, lineHeight: 21, color: colors.slate500 },
  quickRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  quick: {
    flexGrow: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    backgroundColor: colors.slate100,
    paddingHorizontal: 12,
  },
  quickText: { fontSize: 15, fontWeight: "600", color: colors.slate800 },
  hint: {
    marginTop: 14,
    paddingHorizontal: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.slate500,
  },
  body: { fontSize: 16, lineHeight: 22, color: colors.slate800 },
  link: { color: colors.rose, fontWeight: "600" },
  actions: {
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  secondary: { flexDirection: "row", gap: 10 },
  reply: {
    alignSelf: "flex-start",
    maxWidth: "85%",
    backgroundColor: colors.slate100,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  replyMine: { alignSelf: "flex-end", backgroundColor: colors.roseSoft },
  replyMeta: { marginTop: 4, color: colors.slate500, fontSize: 12 },
  compose: { flexDirection: "row", alignItems: "center", gap: 10 },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.rose,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  modal: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
    gap: 10,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.slate900 },
  target: { borderRadius: 12, backgroundColor: colors.slate100, padding: 14, marginBottom: 8 },
  targetOn: { backgroundColor: colors.slate900 },
  targetName: { fontSize: 16, fontWeight: "600", color: colors.slate900 },
  targetMeta: { marginTop: 2, color: colors.slate500, fontSize: 13 },
  targetTextOn: { color: colors.white },
});
