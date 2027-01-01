import {
  AlertCircle,
  Bot,
  Database,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Radius, Spacing, Theme } from '@/constants/theme';
import { sendAssistantMessage } from '@/features/ai/api';
import type { ChatHistoryItem, ChatMessage } from '@/features/ai/types';
import { AppApiError } from '@/lib/api/client';

const SUGGESTED_PROMPTS = [
  'How many students do we have and how many have allergies?',
  'Which ingredients are expiring soon or low on stock?',
  'Give me a quick overview of upcoming weekly menus.',
  'Summarize our current nutrition guidelines.',
];

const TOOL_LABELS: Record<string, string> = {
  get_expiring_ingredients: 'Expiring Stock',
  get_inventory: 'Inventory',
  get_student_count: 'Students & Allergies',
  get_upcoming_menus: 'Weekly Menus',
  get_nutrition_guidelines: 'Nutrition Rules',
};

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi! I am the NutriKitchen AI Assistant. Ask anything about live inventory, expiring batches, student allergy counts, upcoming menus, or nutrition guidelines.',
  toolsUsed: [],
};

export function AssistantTab() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 90);
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [messages.length, loading]);

  const handleSend = async (rawText: string, isRetry = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLastFailedPrompt(null);

    const priorHistory: ChatHistoryItem[] = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    if (!isRetry) {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }

    setLoading(true);
    try {
      const res = await sendAssistantMessage(trimmed, priorHistory);
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.data?.reply || 'No response returned.',
        toolsUsed: Array.isArray(res.data?.toolsUsed) ? res.data.toolsUsed : [],
        model: res.data?.model,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof AppApiError
          ? err.message
          : 'Could not reach the AI Assistant. Check server connection and GEMINI_API_KEY.'
      );
      setLastFailedPrompt(trimmed);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setError(null);
    setLastFailedPrompt(null);
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Chat cleared. Ask about inventory, student counts, upcoming menus, expiring stock, or nutrition guidelines.',
        toolsUsed: [],
      },
    ]);
  };

  const handleShare = (msg: ChatMessage) => {
    Share.share({ message: msg.content }).catch(() => {
      // User dismissed or platform denied share
    });
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowBot]}>
        {!isUser ? (
          <View style={styles.avatarBot}>
            <Bot size={15} color={Theme.violet} />
          </View>
        ) : null}

        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
          <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextBot]}>
            {item.content}
          </Text>

          {!isUser &&
          ((item.toolsUsed && item.toolsUsed.length > 0) ||
            item.model ||
            item.id !== 'welcome') ? (
            <View style={styles.metaWrap}>
              {item.toolsUsed && item.toolsUsed.length > 0 ? (
                <View style={styles.toolsRow}>
                  <Database size={11} color={Theme.mint} />
                  {item.toolsUsed.map((tool) => (
                    <View key={tool} style={styles.toolPill}>
                      <Text style={styles.toolPillText}>
                        {TOOL_LABELS[tool] ?? tool}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.metaFooter}>
                <Text style={styles.modelText} numberOfLines={1}>
                  {item.model ?? ''}
                </Text>
                {item.id !== 'welcome' ? (
                  <Pressable
                    onPress={() => handleShare(item)}
                    style={styles.shareBtn}
                    hitSlop={6}
                  >
                    <Share2 size={11} color={Theme.textSecondary} />
                    <Text style={styles.shareBtnText}>Share / Copy</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        {isUser ? (
          <View style={styles.avatarUser}>
            <User size={14} color={Theme.onMint} />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 140 : 0}
    >
      <View style={styles.headerRow}>
        <Text style={styles.headerSubtitle} numberOfLines={1}>
          Read-only MCP copilot over live school data
        </Text>
        <Pressable onPress={handleClear} style={styles.clearBtn} hitSlop={6}>
          <Trash2 size={13} color={Theme.textSecondary} />
          <Text style={styles.clearBtnText}>Clear</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={
          <View style={styles.footerStack}>
            {loading ? (
              <View style={styles.typingRow}>
                <View style={styles.avatarBot}>
                  <Bot size={15} color={Theme.violet} />
                </View>
                <View style={styles.typingBubble}>
                  <ActivityIndicator size="small" color={Theme.mint} />
                  <Text style={styles.typingText}>
                    Querying live data &amp; drafting answer...
                  </Text>
                </View>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={15} color={Theme.danger} />
                <Text style={styles.errorText}>{error}</Text>
                <View style={styles.errorActions}>
                  {lastFailedPrompt ? (
                    <Pressable
                      onPress={() => void handleSend(lastFailedPrompt, true)}
                      disabled={loading}
                      style={styles.retryBtn}
                    >
                      <RotateCcw size={12} color={Theme.danger} />
                      <Text style={styles.retryBtnText}>Retry</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => {
                      setError(null);
                      setLastFailedPrompt(null);
                    }}
                    hitSlop={8}
                  >
                    <X size={15} color={Theme.danger} />
                  </Pressable>
                </View>
              </View>
            ) : null}

            {messages.length <= 1 ? (
              <View style={styles.suggestedWrap}>
                <Text style={styles.suggestedLabel}>TRY ASKING</Text>
                <View style={styles.suggestedRow}>
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <Pressable
                      key={prompt}
                      disabled={loading}
                      onPress={() => void handleSend(prompt)}
                      style={styles.suggestedChip}
                    >
                      <Text style={styles.suggestedChipText}>{prompt}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        }
      />

      <View style={styles.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask about students, low stock, menus, nutrition..."
          placeholderTextColor={Theme.textMuted}
          editable={!loading}
          maxLength={1000}
          returnKeyType="send"
          onSubmitEditing={() => void handleSend(input)}
          style={styles.input}
        />
        <Pressable
          onPress={() => void handleSend(input)}
          disabled={loading || !input.trim()}
          style={[
            styles.sendBtn,
            (loading || !input.trim()) && styles.sendBtnDisabled,
          ]}
          accessibilityLabel="Send message"
        >
          {loading ? (
            <ActivityIndicator size="small" color={Theme.onMint} />
          ) : (
            <Send size={16} color={Theme.onMint} />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.background,
  },
  headerSubtitle: {
    flex: 1,
    color: Theme.textMuted,
    fontSize: 12,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.surface,
  },
  clearBtnText: {
    color: Theme.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  listContent: {
    padding: Spacing.three,
    paddingBottom: Spacing.three,
    gap: 12,
  },
  footerStack: {
    gap: 10,
    marginTop: 4,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowBot: {
    justifyContent: 'flex-start',
  },
  avatarBot: {
    width: 28,
    height: 28,
    borderRadius: Radius.md,
    backgroundColor: Theme.violetBg,
    borderWidth: 1,
    borderColor: Theme.violetBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  avatarUser: {
    width: 28,
    height: 28,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: Radius.lg,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: Theme.mint,
    borderTopRightRadius: Radius.sm,
  },
  bubbleBot: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderTopLeftRadius: Radius.sm,
  },
  bubbleText: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  bubbleTextUser: {
    color: Theme.onMint,
    fontWeight: '600',
  },
  bubbleTextBot: {
    color: Theme.text,
  },
  metaWrap: {
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    marginTop: 9,
    paddingTop: 8,
    gap: 6,
  },
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  toolPill: {
    backgroundColor: Theme.mintMuted,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  toolPillText: {
    color: Theme.mint,
    fontSize: 10,
    fontWeight: '600',
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modelText: {
    flex: 1,
    color: Theme.textMuted,
    fontSize: 10,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    backgroundColor: Theme.neutralBg,
    borderWidth: 1,
    borderColor: Theme.neutralBorder,
  },
  shareBtnText: {
    color: Theme.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: Radius.lg,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  typingText: {
    color: Theme.textSecondary,
    fontSize: 12.5,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Theme.dangerBg,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  errorText: {
    flex: 1,
    color: Theme.danger,
    fontSize: 12,
  },
  errorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Theme.dangerBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: Theme.background,
  },
  retryBtnText: {
    color: Theme.danger,
    fontSize: 11,
    fontWeight: '700',
  },
  suggestedWrap: {
    marginTop: 6,
    gap: 8,
  },
  suggestedLabel: {
    color: Theme.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginLeft: 2,
  },
  suggestedRow: {
    gap: 7,
  },
  suggestedChip: {
    backgroundColor: Theme.surface,
    borderWidth: 1,
    borderColor: Theme.mintBorder,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  suggestedChipText: {
    color: Theme.mint,
    fontSize: 12.5,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Theme.border,
    backgroundColor: Theme.surface,
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Theme.border,
    backgroundColor: Theme.background,
    paddingHorizontal: 12,
    color: Theme.text,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Theme.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});