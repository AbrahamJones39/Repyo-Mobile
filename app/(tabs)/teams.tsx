import {
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  InfoRow,
  layout,
  ListRow,
  NotLoaded,
  SectionTitle,
} from "@/components/ui";
import { useAuth } from "@/context/auth";
import { api } from "@/lib/api";
import { formatWhen, monthKey } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { TeamInfo } from "@/lib/types";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, Switch, View } from "react-native";

type SharedAssignment = {
  id: string;
  facilityName: string;
  scheduledAt: string;
  status: string;
  repName: string;
  teamCalendarVisibility?: string;
};

type MyAssignment = {
  id: string;
  facilityName: string;
  scheduledAt: string;
  teamCalendarVisibility: string;
};

export default function TeamsScreen() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [shared, setShared] = useState<SharedAssignment[]>([]);
  const [mine, setMine] = useState<MyAssignment[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const teamData = await api<{ teams: TeamInfo[] }>("/api/rep/teams");
      const nextTeams = teamData.teams ?? [];
      setTeams(nextTeams);
      const tid = selectedId || nextTeams[0]?.id || "";
      setSelectedId(tid);
      if (!tid) {
        setShared([]);
        setMine([]);
        setLoaded(true);
        return;
      }
      const coverage = await api<{
        teams: {
          sharedAssignments: SharedAssignment[];
          members: { id: string; assignments?: MyAssignment[] }[];
        }[];
      }>(`/api/company/teams/coverage?teamId=${tid}&month=${monthKey(new Date())}`);
      const team = coverage.teams?.[0];
      const me = team?.members.find((m) => m.id === user?.id);
      const own = me?.assignments ?? [];
      setMine(own);
      // The rep's own requests have their own list below.
      setShared(
        (team?.sharedAssignments ?? []).filter((item) => !own.some((o) => o.id === item.id))
      );
      setLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load teams");
    }
  }, [selectedId, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function setVisible(id: string, visible: boolean) {
    const value = visible ? "SHARED_WITH_TEAM" : "HIDDEN_FROM_TEAM_PEERS";
    setError("");
    // Move the switch right away; load() puts it back if saving fails.
    setMine((items) =>
      items.map((item) => (item.id === id ? { ...item, teamCalendarVisibility: value } : item))
    );
    let failure = "";
    try {
      await api(`/api/requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ teamCalendarVisibility: value }),
      });
    } catch (err) {
      failure = err instanceof Error ? err.message : "Update failed";
    }
    await load();
    if (failure) setError(failure);
  }

  const selected = teams.find((t) => t.id === selectedId);

  if (!loaded) {
    return (
      <ScrollView style={layout.screen} contentContainerStyle={layout.content}>
        <NotLoaded failed={Boolean(error)} onRetry={load} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={layout.screen} contentContainerStyle={layout.content}>
      <ErrorBanner message={error} />
      {!selected ? (
        <EmptyState title="No team yet" subtitle="Ask your manager to add you to one." />
      ) : (
        <>
          {teams.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
              {teams.map((team) => (
                <Chip
                  key={team.id}
                  label={team.name}
                  on={team.id === selectedId}
                  onPress={() => setSelectedId(team.id)}
                />
              ))}
            </View>
          ) : null}

          <Card>
            <ListRow first title={selected.name} />
            <InfoRow label="Manager" value={selected.manager.name} />
            <InfoRow
              label="Members"
              value={selected.members
                .map((m) => (m.id === user?.id ? `${m.name} (you)` : m.name))
                .join("\n")}
            />
          </Card>

          <SectionTitle title="Team schedule" />
          {shared.length === 0 ? (
            <EmptyState title="Nothing from teammates this month" />
          ) : (
            <Card>
              {shared.map((item, index) => (
                <ListRow
                  key={item.id}
                  first={index === 0}
                  title={item.facilityName}
                  subtitle={`${item.repName} · ${formatWhen(item.scheduledAt)}`}
                />
              ))}
            </Card>
          )}

          {mine.length > 0 ? (
            <>
              <SectionTitle
                title="What teammates can see"
                note="Turn off any request you'd rather keep private. Your manager always sees your schedule."
              />
              <Card>
                {mine.map((item, index) => (
                  <ListRow
                    key={item.id}
                    first={index === 0}
                    title={item.facilityName}
                    subtitle={formatWhen(item.scheduledAt)}
                    right={
                      <Switch
                        value={item.teamCalendarVisibility === "SHARED_WITH_TEAM"}
                        onValueChange={(visible) => setVisible(item.id, visible)}
                        accessibilityLabel={`Show ${item.facilityName}, ${formatWhen(item.scheduledAt)}, to teammates`}
                        trackColor={{ true: colors.emerald700, false: colors.slate200 }}
                      />
                    }
                  />
                ))}
              </Card>
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
