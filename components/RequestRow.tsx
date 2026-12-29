import { Badge, ListRow, StatusBadge } from "@/components/ui";
import { formatWhen } from "@/lib/format";
import { urgencyColors, urgencyLabels } from "@/lib/theme";
import { useRouter } from "expo-router";
import { View } from "react-native";

export type RequestSummary = {
  id: string;
  facilityName: string;
  procedureType: string | null;
  scheduledAt: string;
  status: string;
  urgency?: string;
  etaMinutes?: number | null;
};

/** One request in a list: where, what, when, and its status. Tapping opens it. */
export function RequestRow({ request, first }: { request: RequestSummary; first?: boolean }) {
  const router = useRouter();
  const eta =
    request.status === "EN_ROUTE" && request.etaMinutes != null
      ? `ETA ${request.etaMinutes} min`
      : null;
  const finished = ["COMPLETED", "CANCELLED", "DECLINED"].includes(request.status);
  const urgent = !finished && request.urgency && request.urgency !== "SCHEDULED";

  return (
    <ListRow
      first={first}
      title={request.facilityName}
      subtitle={[request.procedureType || "Case", formatWhen(request.scheduledAt), eta]
        .filter(Boolean)
        .join(" · ")}
      onPress={() => router.push(`/request/${request.id}`)}
      right={
        <View style={{ alignItems: "flex-end", gap: 6 }}>
          {urgent ? (
            <Badge
              label={urgencyLabels[request.urgency!] ?? request.urgency!}
              tone={urgencyColors[request.urgency!]}
            />
          ) : null}
          <StatusBadge status={request.status} />
        </View>
      }
    />
  );
}
