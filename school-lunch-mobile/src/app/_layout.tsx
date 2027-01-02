import { DarkTheme, Stack, ThemeProvider, useRouter, useSegments, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  NutriKitchenMark,
  NutriSplashOverlay,
  ObsidianAmbientOverlay,
  PulseDot,
} from '@/components/nutrikitchen-motion';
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
  const segList = segments as readonly string[];
  const isWelcomeScreen = segList[0] === '(auth)' && segList[1] === 'welcome';

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/welcome' as Href);
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments, router]);

  return (
    <View style={styles.root}>
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <NutriKitchenMark size={68} />
          <View style={styles.loadingRow}>
            <PulseDot color={Theme.mint} size={8} />
            <Text style={styles.loadingText}>Restoring NutriKitchen session...</Text>
          </View>
        </View>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: Theme.background },
          }}
        >
          <Stack.Screen name="(auth)" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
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
            name="platform"
            options={{
              headerShown: true,
              title: 'Platform Hub',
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
      )}

      {!isWelcomeScreen ? <ObsidianAmbientOverlay /> : null}
      <NutriSplashOverlay ready={!isLoading} />
    </View>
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
  root: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Theme.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: Theme.textSecondary,
    fontSize: 13.5,
    fontWeight: '500',
  },
});