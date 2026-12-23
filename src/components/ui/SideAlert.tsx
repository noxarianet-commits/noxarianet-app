import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export type SideAlertTone = 'warning' | 'danger' | 'info' | 'success';

export type SideAlertPayload = {
  tone?: SideAlertTone;
  title: string;
  message: string;
  durationMs?: number;
};

type Listener = (payload: SideAlertPayload) => void;
const listeners = new Set<Listener>();

export function showSideAlert(payload: SideAlertPayload) {
  listeners.forEach((listener) => listener(payload));
}

const TONE_META: Record<
  SideAlertTone,
  {
    accent: string;
    iconBg: string;
    icon: 'alert-circle-outline' | 'alert-outline' | 'information-outline' | 'check-circle-outline';
  }
> = {
  warning: {
    accent: colors.gold,
    iconBg: colors.goldSoft,
    icon: 'alert-outline',
  },
  danger: {
    accent: colors.danger,
    iconBg: colors.dangerSoft,
    icon: 'alert-circle-outline',
  },
  info: {
    accent: colors.coral,
    iconBg: colors.coralSoft,
    icon: 'information-outline',
  },
  success: {
    accent: colors.teal,
    iconBg: colors.tealSoft,
    icon: 'check-circle-outline',
  },
};

export function SideAlertHost() {
  const insets = useSafeAreaInsets();
  const [alertData, setAlertData] = useState<SideAlertPayload | null>(null);
  const translateX = useRef(new Animated.Value(380)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 380,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setAlertData(null);
    });
  }, [opacity, translateX]);

  useEffect(() => {
    const handler: Listener = (payload) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setAlertData(payload);
      translateX.setValue(380);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateX, {
          toValue: 0,
          friction: 8,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();

      const duration = payload.durationMs ?? 3600;
      timerRef.current = setTimeout(() => {
        dismiss();
      }, duration);
    };

    listeners.add(handler);
    return () => {
      listeners.delete(handler);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [dismiss, opacity, translateX]);

  if (!alertData) return null;

  const tone = alertData.tone ?? 'warning';
  const meta = TONE_META[tone];

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: Math.max(insets.top, 24) + 10 }]}
    >
      <Animated.View
        style={[
          styles.card,
          {
            borderLeftColor: meta.accent,
            opacity,
            transform: [{ translateX }],
          },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: meta.iconBg }]}>
          <MaterialCommunityIcons name={meta.icon} size={20} color={meta.accent} />
        </View>

        <View style={styles.copy}>
          <AppText variant="titleSmall" style={styles.title} numberOfLines={1}>
            {alertData.title}
          </AppText>
          <AppText variant="bodySmall" style={styles.message} numberOfLines={3}>
            {alertData.message}
          </AppText>
        </View>

        <Pressable
          onPress={dismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Tutup peringatan"
          style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="close" size={16} color={colors.muted} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    right: spacing.base,
    left: spacing.base,
    alignItems: 'flex-end',
    zIndex: 9999,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    shadowColor: '#1C192E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 8,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 13.5,
    color: colors.ink,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedStrong,
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.7,
  },
});
