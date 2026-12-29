import {
  Card,
  ErrorBanner,
  InfoRow,
  layout,
  ListRow,
  PrimaryButton,
  SectionTitle,
  SuccessBanner,
  TextField,
} from "@/components/ui";
import { useAuth } from "@/context/auth";
import {
  api,
  DEFAULT_API_URL,
  getApiUrl,
  PRIVACY_POLICY_URL,
  setApiUrl,
  SUPPORT_EMAIL,
} from "@/lib/api";
import { colors, repStatusLabels } from "@/lib/theme";
import type { AccountProfile } from "@/lib/types";
import { useEffect, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native";

export default function AccountScreen() {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [phone, setPhone] = useState("");
  const [serverUrl, setServerUrl] = useState(DEFAULT_API_URL);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getApiUrl().then(setServerUrl);
    apiProfile();
  }, []);

  async function apiProfile() {
    setError("");
    try {
      const data = await api<AccountProfile>("/api/profile");
      setProfile(data);
      setPhone(data.phone ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    }
  }

  async function saveProfile() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ phone: phone.trim() || null }),
      });
      setMessage("Profile saved");
      await apiProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  function confirmDeleteAccount() {
    const email = profile?.email ?? user?.email ?? "";
    Alert.alert(
      "Delete account",
      "Your account belongs to your company. We'll email GoRepYo support to delete your account and personal data, and you'll be signed out.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Request deletion",
          style: "destructive",
          onPress: async () => {
            const subject = encodeURIComponent("Account deletion request");
            const body = encodeURIComponent(`Please delete my GoRepYo account: ${email}`);
            await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(
              () =>
                Alert.alert(
                  "Delete account",
                  `Email ${SUPPORT_EMAIL} from ${email || "your account email"} to delete your account.`
                )
            );
            await logout();
          },
        },
      ]
    );
  }

  const rep = profile?.repProfile;
  const name = profile?.name ?? user?.name ?? "";
  const details = [
    ["Company", profile?.company?.name],
    ["Manager", profile?.manager?.name],
    ["Group", profile?.homeOrgUnit?.name],
    ["Credentials", rep?.credentialStatus && sentenceCase(rep.credentialStatus)],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  const phoneChanged = profile != null && phone.trim() !== (profile.phone ?? "");

  return (
    <ScrollView
      style={layout.screen}
      contentContainerStyle={layout.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>
            {name
              .split(" ")
              .map((part) => part[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{profile?.email ?? user?.email}</Text>
      </View>

      <ErrorBanner message={error} />
      {error && !profile ? (
        <PrimaryButton title="Try again" variant="outline" onPress={apiProfile} />
      ) : null}
      <SuccessBanner message={message} />

      {details.length > 0 ? (
        <Card>
          {details.map(([label, value], index) => (
            <InfoRow key={label} label={label} value={value} first={index === 0} />
          ))}
        </Card>
      ) : null}

      {profile ? (
        <>
          <SectionTitle title="Phone" note="Providers and your manager use this to reach you." />
          <TextField
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Mobile number"
            accessibilityLabel="Phone"
          />
          {phoneChanged ? (
            <PrimaryButton
              title="Save phone"
              loading={saving}
              onPress={saveProfile}
              style={{ marginTop: 10 }}
            />
          ) : null}
        </>
      ) : null}

      {__DEV__ ? (
        <>
          <SectionTitle title="API server" />
          <TextField
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ marginBottom: 10 }}
          />
          <PrimaryButton
            title="Save server"
            variant="outline"
            onPress={async () => {
              setError("");
              try {
                await setApiUrl(serverUrl);
                setMessage("Server saved. Sign in again if you changed it.");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not save server");
              }
            }}
          />
        </>
      ) : null}

      <Card style={{ marginTop: 28 }}>
        <ListRow
          first
          strong={false}
          icon="shield-checkmark-outline"
          title="Privacy Policy"
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
        />
        <ListRow strong={false} icon="log-out-outline" title="Sign out" onPress={logout} />
        <ListRow
          strong={false}
          icon="trash-outline"
          title="Delete account"
          onPress={confirmDeleteAccount}
        />
      </Card>
    </ScrollView>
  );
}

function sentenceCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replace(/_/g, " ");
}

const styles = StyleSheet.create({
  identity: { alignItems: "center", paddingTop: 8, paddingBottom: 24 },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.slate900,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  initials: { color: colors.white, fontSize: 26, fontWeight: "700" },
  name: { fontSize: 22, fontWeight: "800", color: colors.slate900 },
  email: { marginTop: 4, fontSize: 15, color: colors.slate500 },
});
