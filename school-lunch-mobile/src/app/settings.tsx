import { Globe, User, Users } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { ProfileSecurityTab } from '@/features/settings/components/ProfileSecurityTab';
import { SchoolsTab } from '@/features/settings/components/SchoolsTab';
import { StaffTab } from '@/features/settings/components/StaffTab';
import { useAuth } from '@/lib/auth/AuthContext';

type SettingsTab = 'profile' | 'schools' | 'staff';

export default function SettingsScreen() {
  const { user, hasPermission } = useAuth();
  const isSuperAdmin = user?.role === 'Super Admin';
  const canManageStaff =
    isSuperAdmin ||
    user?.role === 'Administrator' ||
    hasPermission('manage_settings');

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [visited, setVisited] = useState<Record<SettingsTab, boolean>>({
    profile: true,
    schools: false,
    staff: false,
  });
  const [workspaceVersion, setWorkspaceVersion] = useState(0);

  const selectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    setVisited((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
  };

  const showTabBar = isSuperAdmin || canManageStaff;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <View style={styles.hairline} />

      {showTabBar ? (
        <View style={styles.tabBarWrap}>
          <View style={styles.tabBar}>
            <Pressable
              onPress={() => selectTab('profile')}
              style={[
                styles.tabBtn,
                activeTab === 'profile' && styles.tabBtnActive,
              ]}
            >
              <User
                size={14}
                color={activeTab === 'profile' ? Theme.mint : Theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabLabel,
                  activeTab === 'profile' && styles.tabLabelMint,
                ]}
              >
                Profile
              </Text>
            </Pressable>

            {isSuperAdmin ? (
              <Pressable
                onPress={() => selectTab('schools')}
                style={[
                  styles.tabBtn,
                  activeTab === 'schools' && styles.tabBtnActive,
                ]}
              >
                <Globe
                  size={14}
                  color={activeTab === 'schools' ? Theme.violet : Theme.textSecondary}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'schools' && styles.tabLabelViolet,
                  ]}
                >
                  Schools
                </Text>
              </Pressable>
            ) : null}

            {canManageStaff ? (
              <Pressable
                onPress={() => selectTab('staff')}
                style={[
                  styles.tabBtn,
                  activeTab === 'staff' && styles.tabBtnActive,
                ]}
              >
                <Users
                  size={14}
                  color={activeTab === 'staff' ? Theme.sky : Theme.textSecondary}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'staff' && styles.tabLabelSky,
                  ]}
                >
                  Staff
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.contentWrap}>
        {visited.profile ? (
          <View style={[styles.pane, activeTab !== 'profile' && styles.hidden]}>
            <ProfileSecurityTab
              workspaceVersion={workspaceVersion}
              onOpenSchoolsTab={
                isSuperAdmin ? () => selectTab('schools') : undefined
              }
            />
          </View>
        ) : null}

        {isSuperAdmin && visited.schools ? (
          <View style={[styles.pane, activeTab !== 'schools' && styles.hidden]}>
            <SchoolsTab
              onWorkspaceChanged={() => setWorkspaceVersion((v) => v + 1)}
            />
          </View>
        ) : null}

        {canManageStaff && visited.staff ? (
          <View style={[styles.pane, activeTab !== 'staff' && styles.hidden]}>
            <StaffTab workspaceVersion={workspaceVersion} />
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
  tabLabelMint: {
    color: Theme.mint,
    fontWeight: '700',
  },
  tabLabelViolet: {
    color: Theme.violet,
    fontWeight: '700',
  },
  tabLabelSky: {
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