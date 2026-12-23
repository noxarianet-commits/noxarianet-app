import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PropsWithChildren, ReactNode } from 'react';

import { AppLogo } from '@/components/ui/AppLogo';
import { AppText } from '@/components/ui/AppText';
import { KeyboardScreen, ScreenScroll } from '@/components/ui/Screen';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  onBack,
}: PropsWithChildren<{
  eyebrow?: string;
  title: string;
  description: string;
  footer?: ReactNode;
  onBack?: () => void;
}>) {
  return (
    <KeyboardScreen>
      <ScreenScroll
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomInset={40}
      >
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={20}
              color={colors.ink}
            />
            <AppText variant="labelLarge" color={colors.ink}>
              Kembali
            </AppText>
          </Pressable>
        ) : null}

        {/* Formal Brand Header */}
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <AppLogo size={30} rounded />
          </View>
          <AppText variant="titleMedium" style={styles.brandName}>
            NOXARIANET
          </AppText>
        </View>

        {/* Formal Heading */}
        <View style={styles.heading}>
          {eyebrow ? (
            <AppText variant="labelSmall" color={colors.coralDark} style={styles.eyebrow}>
              {eyebrow.toUpperCase()}
            </AppText>
          ) : null}
          <AppText variant="headlineMedium" style={styles.titleText}>
            {title}
          </AppText>
          <AppText variant="bodyMedium" color={colors.muted} style={styles.description}>
            {description}
          </AppText>
        </View>

        {/* Main Body */}
        <View style={styles.body}>{children}</View>

        {/* Footer */}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScreenScroll>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.lg,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    minHeight: 36,
    marginBottom: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    letterSpacing: 1,
    fontFamily: fonts.extraBold,
    fontSize: 15,
    color: colors.ink,
  },
  heading: {
    marginTop: spacing.lg,
    gap: 4,
  },
  eyebrow: {
    letterSpacing: 1,
    marginBottom: 2,
  },
  titleText: {
    fontFamily: fonts.bold,
    color: colors.ink,
    fontSize: 24,
    lineHeight: 30,
  },
  description: {
    fontFamily: fonts.regular,
    lineHeight: 20,
    fontSize: 13.5,
  },
  body: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  footer: {
    marginTop: spacing.xl,
    alignItems: 'center',
  },
});
