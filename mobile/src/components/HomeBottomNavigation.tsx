import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  colors,
  fonts,
  layout,
  shadows,
} from '../theme';
import type { MainTab } from '../types/navigation';
import { AppIcon, type AppIconName } from './AppIcon';
import { useProfile } from '../contexts/ProfileContext';

export type { MainTab } from '../types/navigation';

type HomeBottomNavigationProps = {
  activeTab?: MainTab;
  onTabPress?: (tab: MainTab) => void;
  unreadMessagesCount?: number;
};

const tabs: Array<{
  icon: AppIconName;
  key: MainTab;
  label: string;
}> = [
  { key: 'home', label: 'Home', icon: 'home' },
  {
    key: 'discover',
    label: 'Explore',
    icon: 'discover',
  },
  {
    key: 'activity',
    label: 'Activity',
    icon: 'activity',
  },
  {
    key: 'messages',
    label: 'Messages',
    icon: 'messages',
  },
  { key: 'profile', label: 'Profile', icon: 'profile' },
];

export function HomeBottomNavigation({
  activeTab = 'home',
  onTabPress,
  unreadMessagesCount = 0,
}: HomeBottomNavigationProps) {
  return <WorkspaceBottomNavigation activeTab={activeTab} onTabPress={onTabPress} unreadMessagesCount={unreadMessagesCount} tabs={tabs} />;
}

export function WorkspaceBottomNavigation<T extends string>({
  activeTab,
  onTabPress,
  unreadMessagesCount = 0,
  tabs,
}: {
  activeTab: T;
  onTabPress?: (tab: T) => void;
  unreadMessagesCount?: number;
  tabs: Array<{ key: T; label: string; icon: AppIconName }>;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useProfile();
  return (
    <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.safeArea}>
      <View style={[styles.navigation, { transform: [{ translateY: Math.min(6, insets.bottom) }] }]}>
        {tabs.map((tab) => {
          const active = tab.key === activeTab;

          return (
            <Pressable
              key={tab.key}
              accessibilityLabel={
                tab.key === 'messages' && unreadMessagesCount > 0
                  ? `${t(tab.label)}, ${unreadMessagesCount}`
                  : t(tab.label)
              }
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onTabPress?.(tab.key)}
              style={({ pressed }) => [
                styles.tab,
                active && styles.activeTab,
                pressed && styles.tabPressed,
              ]}
            >
              <View>
                <AppIcon
                  color={active ? colors.white : '#DAE3FF'}
                  name={tab.icon}
                  size={23}
                  solid={active}
                  strokeWidth={active ? 2 : 1.65}
                />
                {tab.key === 'messages' && unreadMessagesCount > 0 && (
                  <View style={styles.notificationDot} />
                )}
              </View>
              {active && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.label, styles.activeLabel]}>
                {t(tab.label)}
              </Text>}
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    position: 'absolute',
    zIndex: 100,
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: layout.screenGutter,
    paddingBottom: 0,
  },
  navigation: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderRadius: 38,
    backgroundColor: colors.primaryDark,
    padding: 6,
    ...shadows.floating,
  },
  tab: {
    flex: 1,
    minWidth: 40,
    minHeight: 50,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 30,
    paddingHorizontal: 2,
    paddingVertical: 5,
  },
  activeTab: {
    flex: 2.8,
    minWidth: 0,
    paddingHorizontal: 10,
    backgroundColor: colors.primaryBrandBlue,
  },
  tabPressed: {
    opacity: 0.62,
  },
  label: {
    color: '#DAE3FF',
    fontFamily: fonts.medium,
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  activeLabel: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontWeight: '600',
  },
  notificationDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 6,
    height: 6,
    borderWidth: 1,
    borderColor: colors.primaryDark,
    borderRadius: 3,
    backgroundColor: colors.error,
  },
});
