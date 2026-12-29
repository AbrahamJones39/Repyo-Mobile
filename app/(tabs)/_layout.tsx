import type { IconName } from "@/components/ui";
import { colors } from "@/lib/theme";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

const TABS: { name: string; title: string; icon: IconName; iconOn: IconName }[] = [
  { name: "index", title: "Home", icon: "home-outline", iconOn: "home" },
  { name: "calendar", title: "Calendar", icon: "calendar-outline", iconOn: "calendar" },
  { name: "facilities", title: "Coverage", icon: "business-outline", iconOn: "business" },
  { name: "teams", title: "Team", icon: "people-outline", iconOn: "people" },
  { name: "account", title: "Account", icon: "person-circle-outline", iconOn: "person-circle" },
];

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShadowVisible: false,
        headerTitleStyle: { fontSize: 18, fontWeight: "700", color: colors.slate900 },
        headerStyle: { backgroundColor: colors.page },
        tabBarActiveTintColor: colors.rose,
        tabBarInactiveTintColor: colors.slate400,
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.hairline },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            // Home has its own large greeting.
            headerShown: tab.name !== "index",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? tab.iconOn : tab.icon} size={size} color={color} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
