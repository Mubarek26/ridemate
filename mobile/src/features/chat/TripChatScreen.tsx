import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputKeyPressEventData,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { io, Socket } from 'socket.io-client';
import { apiClient, refreshAccessToken, SOCKET_BASE_URL } from '../../api/client';
import { useTripDetailsQuery, useTripMessagesQuery } from '../../api/hooks';
import { OfflineBanner } from '../../components/OfflineBanner';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import {
  radius,
  shadows,
  spacing,
  ThemeColors,
  touchTarget,
  useTheme,
  useThemedStyles,
  webNoOutlineStyle,
} from '../../theme';
import { ChatMessage } from '../../types/api';
import { formatDateTime, formatEtb } from '../../utils/format';
import { triggerHaptic } from '../../utils/haptics';
import {
  enqueueOfflineMessage,
  getQueuedMessages,
  removeQueuedMessage,
} from '../../utils/offlineCache';

type Props = NativeStackScreenProps<RootStackParamList, 'TripChat'>;

export function TripChatScreen({ route, navigation }: Props) {
  const { tripId } = route.params;
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isOffline = useAuthStore((s) => s.isOffline);

  const tripQuery = useTripDetailsQuery(tripId);
  const messagesQuery = useTripMessagesQuery(tripId);

  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [queuedMessages, setQueuedMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [someoneTyping, setSomeoneTyping] = useState(false);
  const [socketState, setSocketState] = useState<'connecting' | 'connected' | 'disconnected'>(
    'connecting',
  );

  const socketRef = useRef<Socket | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSendingRef = useRef(false);
  const flushOfflineQueueRef = useRef<() => Promise<void>>(async () => {});

  const appendUniqueMessage = useCallback((msg: ChatMessage) => {
    setLiveMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) {
        return prev;
      }
      return [msg, ...prev];
    });
  }, []);

  useEffect(() => {
    if (messagesQuery.data?.messages) {
      setLiveMessages(messagesQuery.data.messages);
    }
  }, [messagesQuery.data]);

  useEffect(() => {
    void getQueuedMessages(tripId).then(setQueuedMessages);
  }, [tripId]);

  const sendViaRest = useCallback(
    async (body: string): Promise<ChatMessage | null> => {
      try {
        const { data } = await apiClient.post<ChatMessage>(`/trips/${tripId}/messages`, {
          body,
        });
        appendUniqueMessage(data);
        return data;
      } catch {
        return null;
      }
    },
    [tripId, appendUniqueMessage],
  );

  const flushOfflineQueue = useCallback(async () => {
    if (isOffline) {
      return;
    }
    const pending = await getQueuedMessages(tripId);
    for (const msg of pending) {
      const sent = await sendViaRest(msg.body);
      if (sent) {
        await removeQueuedMessage(msg.id);
        setQueuedMessages(await getQueuedMessages(tripId));
      }
    }
  }, [tripId, isOffline, sendViaRest]);

  useEffect(() => {
    flushOfflineQueueRef.current = flushOfflineQueue;
  }, [flushOfflineQueue]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    setSocketState('connecting');
    const socket = io(`${SOCKET_BASE_URL}/chat`, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketState('connected');
      socket.emit('join_trip', { tripId }, (ack?: { ok?: boolean }) => {
        if (ack?.ok) {
          void flushOfflineQueueRef.current();
        }
      });
    });

    socket.on('disconnect', (reason) => {
      setSocketState('disconnected');
      if (reason === 'io server disconnect') {
        void refreshAccessToken().then((fresh) => {
          if (fresh) {
            socket.auth = { token: fresh };
            socket.connect();
          }
        });
      }
    });

    socket.on('connect_error', () => {
      setSocketState('disconnected');
    });

    socket.on('new_message', (msg: ChatMessage) => {
      appendUniqueMessage(msg);
    });

    socket.on('typing', (evt: { userId: string; isTyping: boolean }) => {
      if (evt.userId !== me?.id) {
        setSomeoneTyping(evt.isTyping);
      }
    });

    socket.on('trip_updated', () => {
      void qc.invalidateQueries({ queryKey: ['trip', tripId] });
      void qc.invalidateQueries({ queryKey: ['trip', tripId, 'messages'] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, tripId, me?.id, qc, appendUniqueMessage]);

  const trip = tripQuery.data;
  const joinedMembers = (trip?.members ?? []).filter((m) => m.status === 'joined');
  const otherCallableMembers = joinedMembers.filter(
    (m) => m.userId !== me?.id && m.user.phoneVisible,
  );
  const myMember = joinedMembers.find((m) => m.userId === me?.id);
  const isCancelled = trip?.status === 'cancelled';

  const handleCallPress = () => {
    if (otherCallableMembers.length === 0) {
      return;
    }
    if (otherCallableMembers.length === 1 || Platform.OS === 'web') {
      void Linking.openURL(`tel:${otherCallableMembers[0].user.phone}`);
      return;
    }
    Alert.alert(
      t('chat.callSelectTitle'),
      undefined,
      otherCallableMembers.map((m) => ({
        text: `${m.user.fullName ?? 'Rider'} (${m.user.phone})`,
        onPress: () => void Linking.openURL(`tel:${m.user.phone}`),
      })),
    );
  };

  const handleTextChange = (val: string) => {
    setText(val);
    socketRef.current?.emit('typing', { tripId, isTyping: val.trim().length > 0 });
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      socketRef.current?.emit('typing', { tripId, isTyping: false });
    }, 1500);
  };

  const queueLocally = async (body: string) => {
    const localId = `offline-${Date.now()}`;
    await enqueueOfflineMessage({
      localId,
      tripId,
      body,
      createdAt: new Date().toISOString(),
    });
    setQueuedMessages(await getQueuedMessages(tripId));
  };

  const sendBody = async (rawBody: string) => {
    const trimmed = rawBody.trim();
    if (!trimmed || isCancelled || isSendingRef.current) {
      return;
    }
    isSendingRef.current = true;
    setIsSending(true);
    triggerHaptic('light');
    try {
      socketRef.current?.emit('typing', { tripId, isTyping: false });

      if (isOffline) {
        await queueLocally(trimmed);
        return;
      }

      // Send via REST so the backend persists once, handles JWT refresh, and broadcasts via Socket.IO
      const sent = await sendViaRest(trimmed);
      if (!sent) {
        await queueLocally(trimmed);
      }
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || isCancelled) {
      return;
    }
    setText('');
    await sendBody(trimmed);
  };

  const handleKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
    if (Platform.OS === 'web') {
      const nativeEvt = e.nativeEvent as TextInputKeyPressEventData & { shiftKey?: boolean };
      if (nativeEvt.key === 'Enter' && !nativeEvt.shiftKey) {
        e.preventDefault();
        void handleSend();
      }
    }
  };

  const combinedMessages = [...queuedMessages, ...liveMessages];

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <OfflineBanner />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <View style={styles.pinnedCard}>
          <TouchableOpacity
            style={styles.pinnedInfo}
            onPress={() => navigation.navigate('FareSplit', { tripId })}
          >
            <View style={styles.pinnedHeaderRow}>
              <View
                style={[
                  styles.statusDot,
                  socketState === 'connected'
                    ? styles.dotLive
                    : socketState === 'connecting'
                      ? styles.dotConnecting
                      : styles.dotOffline,
                ]}
              />
              <Text style={styles.statusLabel}>
                {isOffline
                  ? t('chat.statusOffline')
                  : socketState === 'connected'
                    ? t('chat.statusLive')
                    : t('chat.statusConnecting')}
              </Text>
            </View>
            <Text style={styles.pinnedTitle}>
              {trip?.finalFareEtb
                ? t('chat.farePinned', {
                    fare: formatEtb(trip.finalFareEtb),
                    share: formatEtb(myMember?.shareEtb ?? 0),
                  })
                : t('chat.fareNotSetPinned')}
            </Text>
            {trip && (trip.rideApp || trip.carModel || trip.plateNumber) ? (
              <View style={styles.vehicleRow}>
                <Ionicons name="car-sport" size={13} color={colors.accentDark} />
                <Text style={styles.vehiclePinned} numberOfLines={1}>
                  {[trip.rideApp, trip.carModel, trip.plateNumber].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
          {otherCallableMembers.length > 0 ? (
            <TouchableOpacity onPress={handleCallPress} style={styles.callBtn}>
              <Ionicons name="call" size={15} color={colors.white} />
              <Text style={styles.callText}>{t('chat.call')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <FlatList
          data={combinedMessages}
          keyExtractor={(item) => item.id}
          inverted
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="chatbubbles-outline" size={24} color={colors.primary} />
              </View>
              <Text style={styles.emptyText}>{t('chat.emptyMessages')}</Text>
            </View>
          }
          renderItem={({ item }) => {
            if (item.type === 'system') {
              return (
                <View style={styles.systemRow}>
                  <Text style={styles.systemText}>{item.body}</Text>
                </View>
              );
            }

            const isMe = item.senderId === me?.id || Boolean(item.pendingOffline);
            return (
              <View style={[styles.msgWrapper, isMe ? styles.msgRight : styles.msgLeft]}>
                {!isMe ? (
                  <Text style={styles.senderName}>{item.senderName ?? 'Rider'}</Text>
                ) : null}
                <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
                  <Text style={[styles.msgBody, isMe ? styles.msgBodyMe : styles.msgBodyOther]}>
                    {item.body}
                  </Text>
                </View>
                <Text style={styles.msgTime}>
                  {item.pendingOffline
                    ? t('chat.queuedOffline')
                    : formatDateTime(item.createdAt, i18n.language)}
                </Text>
              </View>
            );
          }}
        />

        {someoneTyping ? <Text style={styles.typingText}>{t('chat.typing')}</Text> : null}

        {isCancelled ? (
          <View style={styles.readOnlyBar}>
            <Text style={styles.readOnlyText}>{t('chat.readOnlyCancelled')}</Text>
          </View>
        ) : (
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickStatusRow}
            >
              {[
                t('chat.quickOnMyWay'),
                t('chat.quickAtPickup'),
                t('chat.quickFiveMins'),
                t('chat.quickMainGate'),
              ].map((phrase) => (
                <TouchableOpacity
                  key={phrase}
                  style={[styles.quickChip, isSending && styles.quickChipDisabled]}
                  disabled={isSending}
                  onPress={() => void sendBody(phrase)}
                >
                  <Text style={styles.quickChipText}>{phrase}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.inputBar}>
              <TextInput
                underlineColorAndroid="transparent"
                style={[styles.input, webNoOutlineStyle]}
                placeholder={t('chat.placeholder')}
                placeholderTextColor={colors.textMuted}
                value={text}
                onChangeText={handleTextChange}
                onKeyPress={handleKeyPress}
                maxLength={1000}
                multiline
              />
              <TouchableOpacity
                onPress={() => void handleSend()}
                disabled={isSending}
                style={[styles.sendBtn, (!text.trim() || isSending) && styles.sendBtnIdle]}
                accessibilityRole="button"
                accessibilityLabel={t('chat.send')}
              >
                <Ionicons name="send" size={18} color={colors.white} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.background,
    },
    flex: {
      flex: 1,
    },
    pinnedCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.primaryLight,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
      borderBottomWidth: 1,
      borderBottomColor: theme.primaryBorder,
    },
    pinnedInfo: {
      flex: 1,
      minHeight: touchTarget.minHeight,
      justifyContent: 'center',
    },
    pinnedHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 2,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    dotLive: {
      backgroundColor: theme.success,
    },
    dotConnecting: {
      backgroundColor: theme.accent,
    },
    dotOffline: {
      backgroundColor: theme.danger,
    },
    statusLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.primaryDark,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    pinnedTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    vehicleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 2,
    },
    vehiclePinned: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.accentDark,
      flex: 1,
    },
    callBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: touchTarget.minHeight,
      paddingHorizontal: spacing.md,
      backgroundColor: theme.primary,
      borderRadius: radius.full,
      justifyContent: 'center',
      marginLeft: spacing.sm,
      ...shadows.primary,
    },
    callText: {
      color: theme.white,
      fontWeight: '700',
      fontSize: 13,
    },
    listContent: {
      padding: spacing.lg,
    },
    emptyBox: {
      padding: spacing.xl,
      alignItems: 'center',
    },
    emptyIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    emptyText: {
      fontSize: 13,
      color: theme.textMuted,
      textAlign: 'center',
    },
    systemRow: {
      alignItems: 'center',
      marginVertical: spacing.sm,
    },
    systemText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
      backgroundColor: theme.surfaceMuted,
      paddingHorizontal: spacing.md,
      paddingVertical: 5,
      borderRadius: radius.full,
      textAlign: 'center',
    },
    msgWrapper: {
      marginBottom: spacing.md,
      maxWidth: '82%',
    },
    msgRight: {
      alignSelf: 'flex-end',
      alignItems: 'flex-end',
    },
    msgLeft: {
      alignSelf: 'flex-start',
      alignItems: 'flex-start',
    },
    senderName: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: 3,
      marginLeft: 4,
    },
    bubble: {
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.sm + 3,
      borderRadius: radius.lg,
    },
    bubbleMe: {
      backgroundColor: theme.primary,
      borderBottomRightRadius: 4,
      ...shadows.sm,
    },
    bubbleOther: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderBottomLeftRadius: 4,
      ...shadows.sm,
    },
    msgBody: {
      fontSize: 15,
      lineHeight: 20,
    },
    msgBodyMe: {
      color: theme.white,
    },
    msgBodyOther: {
      color: theme.text,
    },
    msgTime: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 3,
      marginHorizontal: 4,
    },
    typingText: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.xs,
      fontSize: 12,
      color: theme.textMuted,
      fontStyle: 'italic',
    },
    readOnlyBar: {
      padding: spacing.md,
      backgroundColor: theme.surfaceMuted,
      alignItems: 'center',
    },
    readOnlyText: {
      color: theme.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    quickStatusRow: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      gap: spacing.xs + 2,
      backgroundColor: theme.surface,
      borderTopWidth: 1,
      borderTopColor: theme.surfaceMuted,
    },
    quickChip: {
      minHeight: 34,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: theme.primaryLight,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.primaryBorder,
    },
    quickChipDisabled: {
      opacity: 0.6,
    },
    quickChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    inputBar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      padding: spacing.sm + 2,
      backgroundColor: theme.surface,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      gap: spacing.sm,
    },
    input: {
      flex: 1,
      minHeight: touchTarget.minHeight,
      maxHeight: 110,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.xl,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
      fontSize: 15,
      color: theme.text,
    },
    sendBtn: {
      width: touchTarget.minHeight + 2,
      height: touchTarget.minHeight + 2,
      backgroundColor: theme.primary,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.primary,
    },
    sendBtnIdle: {
      opacity: 0.72,
    },
  });
