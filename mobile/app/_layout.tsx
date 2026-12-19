import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '@/i18n';
import { useAuthStore } from '@/store/authStore';
import { colors, paperTheme } from '@/theme';

function NavigationGuard() {
  const { isHydrated, isAuthenticated, hydrate } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!isHydrated) return;
    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isHydrated, isAuthenticated, segments, router]);

  if (!isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontWeight: '600', fontSize: 17 },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="customers/new" options={{ headerShown: true }} />
      <Stack.Screen name="customers/[id]" options={{ headerShown: true }} />
      <Stack.Screen name="customers/edit" options={{ headerShown: true }} />
      <Stack.Screen name="measurements/new" options={{ headerShown: true }} />
      <Stack.Screen name="orders/new" options={{ headerShown: true }} />
      <Stack.Screen name="orders/[id]" options={{ headerShown: true }} />
      <Stack.Screen name="orders/edit" options={{ headerShown: true }} />
      <Stack.Screen name="payments/new" options={{ headerShown: true }} />
      <Stack.Screen name="settings/profile" options={{ headerShown: true }} />
      <Stack.Screen name="settings/services" options={{ headerShown: true }} />
      <Stack.Screen name="settings/export" options={{ headerShown: true }} />
      <Stack.Screen name="settings/account" options={{ headerShown: true }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <StatusBar style="dark" backgroundColor={colors.surface} />
        <NavigationGuard />
      </PaperProvider>
    </SafeAreaProvider>
  );
}
