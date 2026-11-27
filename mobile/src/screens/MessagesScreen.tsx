import { androidShadow } from '../theme/androidShadow';
import { CircleLoader } from '../components/CircleLoader';
import Ionicons from '@expo/vector-icons/Ionicons';
import Entypo from '@expo/vector-icons/Entypo';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConversationListItem, HomeBottomNavigation } from '../components';
import { CarSearchBar } from '../components/CarSearchBar';
import type { MainTab } from '../components';
import { colors, fonts, layout } from '../theme';
import type { ChatConversation } from '../types/chat';

type MessageFilter = 'all' | 'support' | 'unread';

type MessagesScreenProps = {
  subtitle?: string;
  bottomNavigation?: ReactNode;
  conversations: ChatConversation[];
  loading?: boolean;
  error?: string;
  onRefresh?: () => Promise<void>;
  onOpenConversation: (conversationId: string) => void;
  onTabPress?: (tab: MainTab) => void;
  unreadMessagesCount: number;
};

const filters: Array<{ key: MessageFilter; label: string }> = [
  { key: 'all', label: 'All messages' },
];

function lastMessageTime(conversation: ChatConversation) {
  const lastMessage = conversation.messages[conversation.messages.length - 1];
  return lastMessage ? new Date(lastMessage.sentAt).getTime() : 0;
}

export function MessagesScreen({
  subtitle = 'Your rental conversations',
  bottomNavigation,
  conversations,
  loading = false,
  error = '',
  onRefresh,
  onOpenConversation,
  onTabPress,
  unreadMessagesCount,
}: MessagesScreenProps) {
  const [activeFilter, setActiveFilter] = useState<MessageFilter>('all');
  const [notice, setNotice] = useState<string>();
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshLock = useRef(false);
  const refreshConversations = async () => {
    if (!onRefresh || refreshLock.current) return;
    refreshLock.current = true;
    setRefreshing(true);
    try { await onRefresh(); } finally { refreshLock.current = false; setRefreshing(false); }
  };

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(undefined), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const displayedConversations = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return conversations
      .filter((conversation) => {
        const matchesFilter =
          activeFilter === 'all' ||
          (activeFilter === 'unread' && conversation.unreadCount > 0) ||
          (activeFilter === 'support' && conversation.participant.isSupport);
        const matchesSearch =
          !normalizedQuery ||
          `${conversation.participant.name} ${conversation.participant.role} ${conversation.vehicle?.brand ?? ''} ${conversation.vehicle?.model ?? ''}`
            .toLowerCase()
            .includes(normalizedQuery);

        return matchesFilter && matchesSearch;
      })
      .sort((first, second) => {
        if (first.isPinned !== second.isPinned) return first.isPinned ? -1 : 1;
        return lastMessageTime(second) - lastMessageTime(first);
      });
  }, [activeFilter, conversations, searchQuery]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={styles.safeArea}>
            <View style={styles.headerContent}>
              <View style={styles.titleRow}>
                <View>
                  <Text style={styles.title}>Messages</Text>
                  <Text style={styles.subtitle}>
                    {subtitle}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Start a new conversation"
                  accessibilityRole="button"
                  onPress={() =>
                    setNotice(
                      'Open a booking request or rental and tap Message to start its conversation.',
                    )
                  }
                  style={({ pressed }) => [
                    styles.composeButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Entypo color={colors.white} name="new-message" size={22} />
                </Pressable>
              </View>

              <View style={styles.searchContainer}>
                <CarSearchBar backgroundColor={colors.backgroundLight}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search conversations"
                  accessibilityLabel="Search conversations"
                  onFilterPress={() => setShowFilters((shown) => !shown)}
                  filtersExpanded={showFilters}
                  filterCount={activeFilter === 'all' ? 0 : 1}
                />
              </View>

              {(showFilters || activeFilter !== 'all') && <View style={styles.filterRow}>
                {filters.map((filter) => {
                  const active = filter.key === activeFilter;
                  const count =
                    filter.key === 'unread' ? unreadMessagesCount : undefined;

                  return (
                    <Pressable
                      key={filter.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setActiveFilter(filter.key)}
                      style={({ pressed }) => [
                        styles.filterChip,
                        active && styles.activeFilterChip,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          active && styles.activeFilterText,
                        ]}
                      >
                        {filter.label}
                      </Text>
                      {typeof count === 'number' && count > 0 && (
                        <View
                          style={[
                            styles.filterCount,
                            active && styles.activeFilterCount,
                          ]}
                        >
                          <Text
                            style={[
                              styles.filterCountText,
                              active && styles.activeFilterCountText,
                            ]}
                          >
                            {count > 9 ? '9+' : count}
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>}

              <View style={styles.conversationHeader}>
                <Text style={styles.conversationTitle}>Conversations</Text>
                <Text style={styles.conversationCount}>
                  {displayedConversations.length}
                </Text>
              </View>
            </View>
        <FlatList
          contentContainerStyle={[
            styles.listContent,
            !displayedConversations.length && styles.emptyListContent,
          ]}
          data={displayedConversations}
          refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={()=>void refreshConversations()} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" /> : undefined}
          alwaysBounceVertical
          ListFooterComponent={error && displayedConversations.length ? <Text style={styles.emptyText}>{error}</Text> : undefined}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          keyExtractor={(conversation) => conversation.id}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              {loading ? <CircleLoader size={30} /> : <View style={styles.emptyIcon}>
                <Ionicons
                  color={colors.primaryBrandBlue}
                  name="chatbubbles-outline"
                  size={34}
                />
              </View>}
              <Text style={styles.emptyTitle}>{loading ? 'Loading conversations…' : error ? 'Unable to load messages' : conversations.length ? 'No matching conversations' : 'No conversations yet'}</Text>
              <Text style={styles.emptyText}>
                {error || (conversations.length ? 'Try another search.' : 'Messages about your booking requests will appear here.')}
              </Text>
            </View>
          }
          ListHeaderComponent={refreshing && conversations.length > 0 ? <View style={styles.refreshIndicator}><CircleLoader size={24} /></View> : undefined}
          renderItem={({ item }) => (
            <ConversationListItem
              conversation={item}
              onPress={() => onOpenConversation(item.id)}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      </SafeAreaView>

      {notice && (
        <View pointerEvents="none" style={styles.notice}>
          <Ionicons color={colors.white} name="information-circle" size={19} />
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}

      {bottomNavigation ?? <HomeBottomNavigation
        activeTab="messages"
        onTabPress={onTabPress}
        unreadMessagesCount={unreadMessagesCount}
      />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.white,
  },
  safeArea: {
    flex: 1,
  },
  refreshIndicator: {height:48,alignItems:'center',justifyContent:'center'},
  listContent: {
    paddingBottom: 120,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  headerContent: {
    backgroundColor: colors.white,
    paddingHorizontal: layout.screenGutter,
    paddingTop: 25,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: colors.textPrimary,
    fontFamily: fonts.bold,
    fontSize: 25,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 4,
  },
  composeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.primaryBrandBlue,
    shadowColor: colors.primaryBrandBlue,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 7,
    ...androidShadow(5),
  },
  searchContainer: { marginTop: 23 },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 15,
  },
  filterChip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.borderGray,
    borderRadius: 18,
    backgroundColor: colors.backgroundLight,
    paddingHorizontal: 13,
  },
  activeFilterChip: {
    borderColor: colors.primaryBrandBlue,
    backgroundColor: colors.primaryBrandBlue,
  },
  filterText: {
    color: colors.textSecondary,
    fontFamily: fonts.medium,
    fontSize: 13,
    fontWeight: '500',
  },
  activeFilterText: {
    color: colors.white,
  },
  filterCount: {
    minWidth: 20,
    minHeight: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: colors.backgroundLight,
    paddingHorizontal: 4,
  },
  activeFilterCount: {
    backgroundColor: colors.white,
  },
  filterCountText: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    fontWeight: '600',
  },
  activeFilterCountText: {
    color: colors.primaryBrandBlue,
  },
  conversationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingTop: 25,
    paddingBottom: 9,
  },
  conversationTitle: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 16,
    fontWeight: '600',
  },
  conversationCount: {
    minWidth: 22,
    minHeight: 24,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    fontWeight: '600',
    borderRadius: 11,
    backgroundColor: colors.backgroundLight,
    paddingHorizontal: 5,
    paddingTop: 4,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 34,
    paddingBottom: 90,
  },
  emptyIcon: {
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 33,
    backgroundColor: colors.backgroundLight,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 15,
  },
  emptyText: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  notice: {
    position: 'absolute',
    zIndex: 20,
    right: layout.screenGutter,
    bottom: 104,
    left: layout.screenGutter,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 13,
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    ...androidShadow(8),
  },
  noticeText: {
    flex: 1,
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 17,
  },
  pressed: {
    opacity: 0.72,
  },
});
