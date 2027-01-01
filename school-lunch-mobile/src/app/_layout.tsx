import { DarkTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Theme } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth/AuthContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

const ObsidianNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Theme.mint,
    background: Theme.background,
    card: Theme.surface,
    text: Theme.text,
    border: Theme.border,
    notification: Theme.mint,
  },
};

function RootLayoutNav() {
  const { isAuthenticated, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments, router]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Theme.mint} />
        <Text style={styles.loadingText}>Restoring NutriKitchen session…</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Theme.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="food-waste"
        options={{
          headerShown: true,
          title: 'Food Waste Logs',
          headerStyle: { backgroundColor: Theme.surface },
          headerTintColor: Theme.text,
          headerTitleStyle: { color: Theme.text, fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Theme.background },
        }}
      />
      <Stack.Screen
        name="purchase-orders"
        options={{
          headerShown: true,
          title: 'Purchase Orders',
          headerStyle: { backgroundColor: Theme.surface },
          headerTintColor: Theme.text,
          headerTitleStyle: { color: Theme.text, fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Theme.background },
        }}
      />
      <Stack.Screen
        name="vendors"
        options={{
          headerShown: true,
          title: 'Vendors & Pricing',
          headerStyle: { backgroundColor: Theme.surface },
          headerTintColor: Theme.text,
          headerTitleStyle: { color: Theme.text, fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Theme.background },
        }}
      />
      <Stack.Screen
        name="ai-assistant"
        options={{
          headerShown: true,
          title: 'NutriKitchen AI',
          headerStyle: { backgroundColor: Theme.surface },
          headerTintColor: Theme.text,
          headerTitleStyle: { color: Theme.text, fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Theme.background },
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          headerShown: true,
          title: 'Settings & Profile',
          headerStyle: { backgroundColor: Theme.surface },
          headerTintColor: Theme.text,
          headerTitleStyle: { color: Theme.text, fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Theme.background },
        }}
      />
      <Stack.Screen
        name="reports"
        options={{
          headerShown: true,
          title: 'Reports & Analytics',
          headerStyle: { backgroundColor: Theme.surface },
          headerTintColor: Theme.text,
          headerTitleStyle: { color: Theme.text, fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: Theme.background },
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={ObsidianNavTheme}>
        <StatusBar style="light" />
        <AuthProvider>
          <RootLayoutNav />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: Theme.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingText: {
    color: Theme.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
});
