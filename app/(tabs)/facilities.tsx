import {
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  layout,
  ListRow,
  NotLoaded,
  PrimaryButton,
  SectionTitle,
  SuccessBanner,
  TextField,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, procedureTypes } from "@/lib/theme";
import type { HealthcareSite, RepProfile } from "@/lib/types";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type Area = { state: string; county: string; zipCode: string };

type Coverage = {
  sites: HealthcareSite[];
  products: string[];
  radius: string;
  areas: Area[];
};

const hasContent = (area: Area) => Boolean(area.state || area.county || area.zipCode);

/** What would be sent to the server, for spotting unsaved changes. */
function fingerprint(coverage: Coverage) {
  return JSON.stringify([
    coverage.sites.map((s) => s.id),
    [...coverage.products].sort(),
    Number(coverage.radius) || 50,
    coverage.areas.filter(hasContent),
  ]);
}

export default function CoverageScreen() {
  const [saved, setSaved] = useState("");
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<HealthcareSite[]>([]);
  const [areasOpen, setAreasOpen] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [profile, sites] = await Promise.all([
        api<RepProfile | null>("/api/rep/profile"),
        api<HealthcareSite[]>("/api/rep/site-coverage"),
      ]);
      const next: Coverage = {
        sites: sites ?? [],
        products: profile?.products ?? [],
        radius: String(profile?.travelRadiusMiles ?? 50),
        areas: (profile?.territories ?? []).map((t) => ({
          state: t.state ?? "",
          county: t.county ?? "",
          zipCode: t.zipCode ?? "",
        })),
      };
      setCoverage(next);
      setSaved(fingerprint(next));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load coverage");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function searchSites(text: string) {
    setQuery(text);
    if (text.trim().length < 2) {
      setResults([]);
      return;
    }
    try {
      const data = await api<HealthcareSite[]>(
        `/api/healthcare-sites?q=${encodeURIComponent(text.trim())}&limit=50`
      );
      if (!Array.isArray(data)) return setResults([]);
      // The server also returns facilities that don't match, so put real matches first.
      const wanted = text.trim().toLowerCase();
      const isClose = (site: HealthcareSite) => site.name.toLowerCase().includes(wanted);
      setResults([...data.filter(isClose), ...data.filter((s) => !isClose(s))].slice(0, 8));
    } catch {
      setResults([]);
    }
  }

  // Saving replaces everything here, so never show unloaded data as blank.
  if (!coverage) {
    return (
      <ScrollView style={layout.screen} contentContainerStyle={layout.content}>
        <NotLoaded failed={Boolean(error)} onRetry={load} />
      </ScrollView>
    );
  }

  const { sites, products, radius, areas } = coverage;
  const changed = fingerprint(coverage) !== saved;

  function update(change: Partial<Coverage>) {
    setMessage("");
    setCoverage((current) => (current ? { ...current, ...change } : current));
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await Promise.all([
        api("/api/rep/territory", {
          method: "PUT",
          body: JSON.stringify({ territories: areas.filter(hasContent) }),
        }),
        api("/api/rep/site-coverage", {
          method: "PUT",
          body: JSON.stringify({ siteIds: sites.map((s) => s.id) }),
        }),
        api("/api/rep/profile", {
          method: "PATCH",
          body: JSON.stringify({ travelRadiusMiles: Number(radius) || 50, products }),
        }),
      ]);
      await load();
      setMessage("Coverage saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={layout.screen}>
      <ScrollView
        contentContainerStyle={layout.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <ErrorBanner message={error} />
        <SuccessBanner message={message} />

        <Text style={styles.heading} accessibilityRole="header">
          Facilities
        </Text>
        <TextField
          value={query}
          onChangeText={searchSites}
          placeholder="Search hospitals or clinics to add"
          autoCorrect={false}
        />
        {results.length > 0 ? (
          <Card style={{ marginTop: 8 }}>
            {results.map((site, index) => (
              <ListRow
                key={site.id}
                first={index === 0}
                title={site.name}
                subtitle={[site.city, site.state, site.zipCode].filter(Boolean).join(", ")}
                right={<Ionicons name="add-circle" size={24} color={colors.rose} />}
                onPress={() => {
                  if (!sites.some((s) => s.id === site.id)) update({ sites: [...sites, site] });
                  setQuery("");
                  setResults([]);
                }}
              />
            ))}
          </Card>
        ) : null}
        <View style={{ height: 12 }} />
        {sites.length === 0 ? (
          <EmptyState
            title="No facilities yet"
            subtitle="Search above to add the hospitals and clinics you cover."
          />
        ) : (
          <Card>
            {sites.map((site, index) => (
              <ListRow
                key={site.id}
                first={index === 0}
                title={site.name}
                subtitle={[site.city, site.state].filter(Boolean).join(", ")}
                right={
                  <Pressable
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${site.name}`}
                    onPress={() => update({ sites: sites.filter((s) => s.id !== site.id) })}
                  >
                    <Ionicons name="close" size={20} color={colors.slate400} />
                  </Pressable>
                }
              />
            ))}
          </Card>
        )}

        <SectionTitle
          title="Procedures and products"
          note={
            products.length
              ? "You'll only get requests for the ones you select."
              : "None selected, so you'll get requests for all of them."
          }
        />
        <View style={styles.chips}>
          {procedureTypes.map((product) => {
            const on = products.includes(product);
            return (
              <Chip
                key={product}
                label={product}
                on={on}
                onPress={() =>
                  update({
                    products: on ? products.filter((p) => p !== product) : [...products, product],
                  })
                }
              />
            );
          })}
        </View>

        <SectionTitle title="Travel" />
        <Card padded style={styles.radiusRow}>
          <Text style={styles.radiusLabel}>Farthest I'll travel</Text>
          <TextField
            value={radius}
            onChangeText={(value) => update({ radius: value.replace(/[^0-9.]/g, "") })}
            keyboardType="number-pad"
            accessibilityLabel="Travel radius in miles"
            style={styles.radius}
          />
          <Text style={styles.radiusLabel}>miles</Text>
        </Card>

        <Pressable
          style={styles.disclosure}
          accessibilityRole="button"
          accessibilityState={{ expanded: areasOpen }}
          onPress={() => setAreasOpen((open) => !open)}
        >
          <Text style={styles.disclosureText}>
            ZIP and county areas{areas.length ? ` (${areas.length})` : ""}
          </Text>
          <Ionicons
            name={areasOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.slate500}
          />
        </Pressable>
        {areasOpen ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.note}>
              For reference only. Requests are matched by the facilities above.
            </Text>
            {areas.map((area, index) => {
              const edit = (change: Partial<Area>) =>
                update({ areas: areas.map((a, i) => (i === index ? { ...a, ...change } : a)) });
              return (
                <View key={index} style={styles.area}>
                  <TextField
                    value={area.state}
                    onChangeText={(state) => edit({ state })}
                    placeholder="State"
                    style={{ flex: 2 }}
                  />
                  <TextField
                    value={area.county}
                    onChangeText={(county) => edit({ county })}
                    placeholder="County"
                    style={{ flex: 4 }}
                  />
                  <TextField
                    value={area.zipCode}
                    onChangeText={(zipCode) => edit({ zipCode })}
                    placeholder="ZIP"
                    style={{ flex: 3 }}
                  />
                </View>
              );
            })}
            <PrimaryButton
              title="Add area"
              variant="outline"
              onPress={() => update({ areas: [...areas, { state: "", county: "", zipCode: "" }] })}
            />
          </View>
        ) : null}
      </ScrollView>

      {changed ? (
        <View style={styles.saveBar}>
          <PrimaryButton title="Save changes" onPress={save} loading={saving} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.slate900,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  radiusRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  radiusLabel: { fontSize: 16, color: colors.slate800 },
  radius: { flex: 1, minWidth: 60, textAlign: "center" },
  disclosure: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  disclosureText: { fontSize: 15, fontWeight: "600", color: colors.slate600 },
  note: { fontSize: 13, lineHeight: 18, color: colors.slate500, paddingHorizontal: 4 },
  area: { flexDirection: "row", gap: 8 },
  saveBar: {
    padding: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
});
