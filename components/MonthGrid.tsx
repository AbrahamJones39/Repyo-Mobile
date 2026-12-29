import { colors } from "@/lib/theme";
import { Ionicons } from "@expo/vector-icons";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

export function MonthGrid({
  month,
  onMonthChange,
  onDayPress,
  marked,
  isSelected,
  isDisabled,
}: {
  month: Date;
  onMonthChange: (month: Date) => void;
  onDayPress: (day: Date) => void;
  /** Days to put a dot under, as yyyy-MM-dd. */
  marked?: Set<string>;
  isSelected: (day: Date) => boolean;
  isDisabled?: (day: Date) => boolean;
}) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month)),
    end: endOfWeek(endOfMonth(month)),
  });

  return (
    <View>
      <View style={styles.nav}>
        <Pressable
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => onMonthChange(subMonths(month, 1))}
        >
          <Ionicons name="chevron-back" size={22} color={colors.slate600} />
        </Pressable>
        <Text style={styles.month}>{format(month, "MMMM yyyy")}</Text>
        <Pressable
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => onMonthChange(addMonths(month, 1))}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.slate600} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
          <Text key={index} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>
      <View style={styles.week}>
        {days.map((day) => {
          const key = dayKey(day);
          // Blank cells keep the columns aligned without showing other months.
          if (!isSameMonth(day, month)) return <View key={key} style={styles.cell} />;
          const selected = isSelected(day);
          const disabled = isDisabled?.(day) ?? false;
          return (
            <Pressable
              key={key}
              style={styles.cell}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              accessibilityLabel={`${format(day, "MMMM d")}${marked?.has(key) ? ", has requests" : ""}`}
              onPress={() => onDayPress(day)}
            >
              <View style={[styles.day, selected && styles.daySelected]}>
                <Text
                  style={[
                    styles.dayText,
                    isToday(day) && styles.today,
                    disabled && { color: colors.slate400 },
                    selected && { color: colors.white },
                  ]}
                >
                  {format(day, "d")}
                </Text>
              </View>
              <View style={[styles.dot, marked?.has(key) && { backgroundColor: colors.rose }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    marginBottom: 14,
  },
  month: { fontSize: 18, fontWeight: "700", color: colors.slate900 },
  week: { flexDirection: "row", flexWrap: "wrap" },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: colors.slate400,
    marginBottom: 4,
  },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: "center", justifyContent: "center" },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  daySelected: { backgroundColor: colors.slate900 },
  dayText: { fontSize: 16, color: colors.slate800 },
  today: { color: colors.rose, fontWeight: "800" },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
});
