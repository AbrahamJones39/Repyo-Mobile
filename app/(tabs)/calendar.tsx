import { dayKey, MonthGrid } from "@/components/MonthGrid";
import { RequestRow } from "@/components/RequestRow";
import {
  Card,
  EmptyState,
  ErrorBanner,
  InfoRow,
  layout,
  ListRow,
  NotLoaded,
  PrimaryButton,
  SectionTitle,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatTime, monthKey } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { CalendarPayload } from "@/lib/types";
import { endOfDay, format, isBefore, isSameDay, startOfDay } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEFAULT_RULES: CalendarPayload["rules"] = [1, 2, 3, 4, 5].map((day) => ({
  dayOfWeek: day,
  startTime: "08:00",
  endTime: "17:00",
  dayLabel: WEEKDAYS[day],
}));

/** Joins neighbouring days with the same hours, so a normal week is one line. */
function groupHours(rules: CalendarPayload["rules"]) {
  const groups: { from: number; to: number; hours: string }[] = [];
  const sorted = [...rules].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)
  );
  for (const rule of sorted) {
    const hours = `${formatTime(rule.startTime)} – ${formatTime(rule.endTime)}`;
    const last = groups[groups.length - 1];
    if (last && last.hours === hours && last.to === rule.dayOfWeek - 1) last.to = rule.dayOfWeek;
    else groups.push({ from: rule.dayOfWeek, to: rule.dayOfWeek, hours });
  }
  return groups.map((group) => ({
    label:
      group.from === group.to
        ? WEEKDAYS[group.from]
        : `${WEEKDAYS[group.from]} – ${WEEKDAYS[group.to]}`,
    hours: group.hours,
  }));
}

export default function CalendarScreen() {
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [data, setData] = useState<CalendarPayload | null>(null);
  const [error, setError] = useState("");
  const [timeOffOpen, setTimeOffOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const month = monthKey(viewDate);

  const load = useCallback(async () => {
    setError("");
    try {
      const payload = await api<CalendarPayload>(`/api/rep/calendar?month=${month}`);
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load calendar");
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveHours() {
    setSaving(true);
    setError("");
    try {
      await api("/api/rep/calendar", {
        method: "PUT",
        body: JSON.stringify({ rules: DEFAULT_RULES }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save hours");
    } finally {
      setSaving(false);
    }
  }

  // Until this loads there is nothing true to show, including the hours below.
  if (!data) {
    return (
      <ScrollView style={layout.screen} contentContainerStyle={layout.content}>
        <NotLoaded failed={Boolean(error)} onRetry={load} />
      </ScrollView>
    );
  }

  const requests = selectedDay
    ? data.requests.filter((r) => isSameDay(new Date(r.scheduledAt), selectedDay))
    : data.requests;
  const hours = groupHours(data.rules ?? []);

  return (
    <ScrollView style={layout.screen} contentContainerStyle={layout.content}>
      <ErrorBanner message={error} />
      <Card padded>
        <MonthGrid
          month={viewDate}
          onMonthChange={(next) => {
            setSelectedDay(null);
            setViewDate(next);
          }}
          marked={new Set(data.requests.map((r) => dayKey(new Date(r.scheduledAt))))}
          isSelected={(day) => selectedDay != null && isSameDay(day, selectedDay)}
          onDayPress={(day) =>
            setSelectedDay((current) => (current && isSameDay(current, day) ? null : day))
          }
        />
      </Card>

      <SectionTitle title={selectedDay ? format(selectedDay, "EEEE, MMM d") : format(viewDate, "MMMM")} />
      {requests.length === 0 ? (
        <EmptyState title={selectedDay ? "Nothing on this day" : "Nothing scheduled this month"} />
      ) : (
        <Card>
          {requests.map((request, index) => (
            <RequestRow key={request.id} request={request} first={index === 0} />
          ))}
        </Card>
      )}

      <SectionTitle
        title="Working hours"
        note={
          hours.length
            ? "Providers can only request you during these hours. Change them on gorepyo.com."
            : "You haven't set any, so providers can request you at any time."
        }
      />
      {hours.length ? (
        <Card>
          {hours.map((group, index) => (
            <InfoRow
              key={`${group.label}-${group.hours}`}
              label={group.label}
              value={group.hours}
              first={index === 0}
            />
          ))}
        </Card>
      ) : (
        <PrimaryButton
          title="Use Mon – Fri, 8 AM – 5 PM"
          variant="outline"
          onPress={saveHours}
          loading={saving}
        />
      )}

      <SectionTitle title={`Time off in ${format(viewDate, "MMMM")}`} />
      {(data.blocks ?? []).length > 0 ? (
        <Card style={{ marginBottom: 12 }}>
          {data.blocks.map((block, index) => {
            const start = format(new Date(block.startAt), "MMM d");
            const end = format(new Date(block.endAt), "MMM d");
            return (
              <ListRow
                key={block.id}
                first={index === 0}
                strong={false}
                title={start === end ? start : `${start} – ${end}`}
                right={
                  <Text style={{ color: colors.slate500 }}>
                    {block.type === "VACATION" ? "Vacation" : "Off"}
                  </Text>
                }
              />
            );
          })}
        </Card>
      ) : null}
      <PrimaryButton title="Add time off" variant="outline" onPress={() => setTimeOffOpen(true)} />

      <TimeOffSheet
        visible={timeOffOpen}
        onClose={() => setTimeOffOpen(false)}
        onSaved={(start) => {
          setTimeOffOpen(false);
          // Only one month is loaded at a time, so go to where the new time off shows.
          if (monthKey(start) === month) {
            load();
          } else {
            setSelectedDay(null);
            setViewDate(start);
          }
        }}
      />
    </ScrollView>
  );
}

/** Tap the first and last day off. */
function TimeOffSheet({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: (start: Date) => void;
}) {
  const [month, setMonth] = useState(new Date());
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMonth(new Date());
    setStart(null);
    setEnd(null);
    setError("");
  }, [visible]);

  function pick(day: Date) {
    if (!start || end || isBefore(day, start)) {
      setStart(day);
      setEnd(null);
    } else {
      setEnd(day);
    }
  }

  async function save() {
    if (!start) return;
    setSaving(true);
    setError("");
    try {
      await api("/api/rep/calendar", {
        method: "POST",
        body: JSON.stringify({
          type: "VACATION",
          // Whole days on the rep's own clock, including the last one.
          startAt: startOfDay(start).toISOString(),
          endAt: endOfDay(end ?? start).toISOString(),
        }),
      });
      onSaved(start);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add time off");
    } finally {
      setSaving(false);
    }
  }

  const last = end ?? start;
  const summary = !start
    ? "Tap your first day off."
    : !end
      ? `${format(start, "MMM d")}. Tap your last day, or save just this one.`
      : `${format(start, "MMM d")} – ${format(end, "MMM d")}`;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Add time off</Text>
          <Text style={styles.summary}>{summary}</Text>
          <ErrorBanner message={error} />
          <MonthGrid
            month={month}
            onMonthChange={setMonth}
            onDayPress={pick}
            isDisabled={(day) => isBefore(day, startOfDay(new Date()))}
            isSelected={(day) => Boolean(start && last && day >= startOfDay(start) && day <= last)}
          />
          <PrimaryButton title="Save time off" onPress={save} loading={saving} disabled={!start} />
          <PrimaryButton title="Cancel" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
    gap: 10,
  },
  sheetTitle: { fontSize: 20, fontWeight: "800", color: colors.slate900 },
  summary: { fontSize: 15, color: colors.slate500, marginBottom: 6 },
});
