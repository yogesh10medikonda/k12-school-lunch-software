import { Bot, Package, TrendingDown } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { AssistantTab } from '@/features/ai/components/AssistantTab';
import { PredictiveInventoryTab } from '@/features/ai/components/PredictiveInventoryTab';
import { WastePreventionTab } from '@/features/ai/components/WastePreventionTab';

type AiTab = 'assistant' | 'waste' | 'forecast';

export default function AIAssistantScreen() {
  const [activeTab, setActiveTab] = useState<AiTab>('assistant');
  const [visited, setVisited] = useState<Record<AiTab, boolean>>({
    assistant: true,
    waste: false,
    forecast: false,
  });

  const selectTab = (tab: AiTab) => {
    setActiveTab(tab);
    setVisited((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <View style={styles.hairline} />

      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          <Pressable
            onPress={() => selectTab('assistant')}
            style={[styles.tabBtn, activeTab === 'assistant' && styles.tabBtnActive]}
          >
            <Bot
              size={14}
              color={activeTab === 'assistant' ? Theme.violet : Theme.textSecondary}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'assistant' && styles.tabLabelActiveViolet,
              ]}
              numberOfLines={1}
            >
              Assistant
            </Text>
          </Pressable>

          <Pressable
            onPress={() => selectTab('waste')}
            style={[styles.tabBtn, activeTab === 'waste' && styles.tabBtnActive]}
          >
            <TrendingDown
              size={14}
              color={activeTab === 'waste' ? Theme.mint : Theme.textSecondary}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'waste' && styles.tabLabelActiveMint,
              ]}
              numberOfLines={1}
            >
              Waste Rescue
            </Text>
          </Pressable>

          <Pressable
            onPress={() => selectTab('forecast')}
            style={[styles.tabBtn, activeTab === 'forecast' && styles.tabBtnActive]}
          >
            <Package
              size={14}
              color={activeTab === 'forecast' ? Theme.sky : Theme.textSecondary}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'forecast' && styles.tabLabelActiveSky,
              ]}
              numberOfLines={1}
            >
              Forecast
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.contentWrap}>
        {visited.assistant ? (
          <View style={[styles.pane, activeTab !== 'assistant' && styles.hidden]}>
            <AssistantTab />
          </View>
        ) : null}

        {visited.waste ? (
          <View style={[styles.pane, activeTab !== 'waste' && styles.hidden]}>
            <WastePreventionTab />
          </View>
        ) : null}

        {visited.forecast ? (
          <View style={[styles.pane, activeTab !== 'forecast' && styles.hidden]}>
            <PredictiveInventoryTab />
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Theme.background,
  },
  hairline: {
    height: 1,
    backgroundColor: Theme.border,
  },
  tabBarWrap: {
    backgroundColor: Theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    paddingHorizontal: Spacing.three,
    paddingVertical: 9,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Theme.background,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.md,
    padding: 3,
    gap: 3,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 34,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
  },
  tabBtnActive: {
    backgroundColor: Theme.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.border,
  },
  tabLabel: {
    color: Theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  tabLabelActiveViolet: {
    color: Theme.violet,
    fontWeight: '700',
  },
  tabLabelActiveMint: {
    color: Theme.mint,
    fontWeight: '700',
  },
  tabLabelActiveSky: {
    color: Theme.sky,
    fontWeight: '700',
  },
  contentWrap: {
    flex: 1,
  },
  pane: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
});