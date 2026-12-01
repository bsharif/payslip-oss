import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function Layout() {
  return (
    <>
      <StatusBar style="auto" />
      <Tabs
        screenOptions={{
          headerTitleStyle: { fontWeight: "600" },
          tabBarActiveTintColor: "#2f6fed",
          tabBarInactiveTintColor: "#8b93a1",
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Estimate",
            tabBarIcon: ({ color, size }) => <Ionicons name="calculator-outline" color={color as string} size={size} />,
          }}
        />
        <Tabs.Screen
          name="import"
          options={{
            title: "Import",
            tabBarIcon: ({ color, size }) => <Ionicons name="document-attach-outline" color={color as string} size={size} />,
          }}
        />
        <Tabs.Screen
          name="payslips"
          options={{
            title: "Payslips",
            tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" color={color as string} size={size} />,
          }}
        />
      </Tabs>
    </>
  );
}
