import { Stack } from 'expo-router';
import React from 'react';
import { Theme } from '@/constants/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Theme.background },
      }}
    />
  );
}
