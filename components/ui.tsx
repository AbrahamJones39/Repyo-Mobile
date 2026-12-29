import type React from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import {
  colors,
  requestStatusLabels,
  statusColors,
  urgencyColors,
  urgencyLabels,
} from "@/lib/theme";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** Page background and padding shared by every screen. */
export const layout = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 16, paddingBottom: 48 },
});

/** White group. Give it ListRows, or padded content of its own. */
export function Card({
  children,
  padded,
  style,
}: {
  children: React.ReactNode;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, padded && { padding: 16 }, style]}>{children}</View>;
}

export function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {note ? <Text style={styles.sectionNote}>{note}</Text> : null}
    </View>
  );
}

/** One line of a Card. Every row but the first draws a divider above itself. */
export function ListRow({
  title,
  subtitle,
  icon,
  right,
  first,
  onPress,
  strong = true,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string | null;
  icon?: IconName;
  right?: React.ReactNode;
  first?: boolean;
  onPress?: () => void;
  strong?: boolean;
  accessibilityLabel?: string;
}) {
  const content = (
    <>
      {icon ? <Ionicons name={icon} size={20} color={colors.slate400} /> : null}
      <View style={[styles.rowBody, !first && styles.rowDivider]}>
        <View style={{ flex: 1 }}>
          <Text style={strong ? styles.rowTitle : styles.rowPlain}>{title}</Text>
          {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </>
  );

  // A Pressable would hide a switch or button inside the row from VoiceOver.
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.slate50 }]}
    >
      {content}
    </Pressable>
  );
}

/** Label on the left, value on the right. */
export function InfoRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.rowBody, !first && styles.rowDivider]}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && styles.chipOn]}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function TextField({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.slate400} {...props} style={[styles.field, style]} />;
}

export function SuccessBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View style={styles.success}>
      <Ionicons name="checkmark-circle" size={18} color={colors.emerald700} />
      <Text style={styles.successText}>{message}</Text>
    </View>
  );
}

const brandIconSize = { sm: 32, md: 40, lg: 52 } as const;
const brandRadius = { sm: 8, md: 12, lg: 14 } as const;

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const fontSize = size === "lg" ? 34 : size === "sm" ? 20 : 26;
  const dim = brandIconSize[size];
  return (
    <View style={styles.brandRow}>
      <Image
        source={require("../assets/images/logo.png")}
        accessibilityLabel="GoRepYo"
        style={{
          width: dim,
          height: dim,
          borderRadius: brandRadius[size],
        }}
      />
      <Text style={[styles.brandText, { fontSize }]}>
        <Text style={{ color: colors.rose }}>Go</Text>
        <Text style={{ color: colors.slate900 }}>RepYo</Text>
      </Text>
    </View>
  );
}

export function Badge({
  label,
  tone,
}: {
  label: string;
  tone?: { bg: string; text: string };
}) {
  return (
    <View style={[styles.badge, { backgroundColor: tone?.bg ?? colors.slate100 }]}>
      <Text style={[styles.badgeText, { color: tone?.text ?? colors.slate600 }]}>
        {label}
      </Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      label={requestStatusLabels[status] ?? status}
      tone={statusColors[status]}
    />
  );
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  return (
    <Badge
      label={urgencyLabels[urgency] ?? urgency}
      tone={urgencyColors[urgency]}
    />
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
  variant = "primary",
  style,
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "outline" | "ghost";
  style?: StyleProp<ViewStyle>;
}) {
  const palette =
    variant === "outline"
      ? styles.outlineButton
      : variant === "ghost"
        ? styles.ghostButton
        : styles.primaryButton;
  const text =
    variant === "outline"
      ? styles.outlineButtonText
      : variant === "ghost"
        ? styles.ghostButtonText
        : styles.primaryButtonText;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={[
        styles.button,
        palette,
        (disabled || loading) && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? colors.white : colors.rose} />
      ) : (
        <Text style={text}>{title}</Text>
      )}
    </Pressable>
  );
}

export function EmptyState({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** Stands in for a screen's content until its data has loaded, so blanks never look real. */
export function NotLoaded({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (!failed) return <ActivityIndicator color={colors.rose} style={{ marginTop: 32 }} />;
  return (
    <View style={{ gap: 12 }}>
      <EmptyState title="Couldn't load this screen" subtitle="Check your connection and try again." />
      <PrimaryButton title="Try again" onPress={onRetry} />
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View style={styles.error}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 16, overflow: "hidden" },
  section: { marginTop: 28, marginBottom: 10, paddingHorizontal: 4 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: colors.slate900 },
  sectionNote: { marginTop: 3, fontSize: 13, lineHeight: 18, color: colors.slate500 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 16 },
  rowBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingVertical: 12,
    paddingRight: 16,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.hairline },
  rowTitle: { fontSize: 16, fontWeight: "600", color: colors.slate900 },
  rowPlain: { fontSize: 16, color: colors.slate800 },
  rowSubtitle: { marginTop: 3, fontSize: 14, lineHeight: 19, color: colors.slate500 },
  infoLabel: { fontSize: 15, color: colors.slate500 },
  infoValue: { flex: 1, fontSize: 15, color: colors.slate900, textAlign: "right" },
  chip: {
    borderRadius: 999,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipOn: { backgroundColor: colors.slate900 },
  chipText: { color: colors.slate600, fontWeight: "600", fontSize: 14 },
  chipTextOn: { color: colors.white },
  field: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.slate200,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.slate900,
  },
  success: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.emerald50,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  successText: { flex: 1, color: colors.emerald700, fontWeight: "600" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandText: { fontWeight: "800", letterSpacing: -0.6 },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  button: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryButton: { backgroundColor: colors.rose },
  outlineButton: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.slate200 },
  ghostButton: { backgroundColor: "transparent" },
  primaryButtonText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  outlineButtonText: { color: colors.slate800, fontWeight: "600", fontSize: 16 },
  ghostButtonText: { color: colors.slate600, fontWeight: "600", fontSize: 16 },
  empty: { backgroundColor: colors.white, borderRadius: 16, padding: 24, alignItems: "center" },
  emptyTitle: { fontSize: 16, color: colors.slate800, fontWeight: "600", textAlign: "center" },
  emptySubtitle: { marginTop: 6, color: colors.slate500, textAlign: "center", lineHeight: 20 },
  error: { backgroundColor: colors.red50, borderRadius: 12, padding: 12, marginBottom: 12 },
  errorText: { color: colors.red700, fontSize: 14 },
});
