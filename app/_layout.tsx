import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function Layout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontWeight: "600" },
          headerLargeTitle: false,
        }}
      >
        <Stack.Screen name="index" options={{ title: "Take-home estimate" }} />
      </Stack>
    </>
  );
}
