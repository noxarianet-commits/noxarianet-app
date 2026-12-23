import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  useSafeAreaInsets,
  type Edge,
} from 'react-native-safe-area-context';

import { colors, layout } from '@/theme/tokens';

type ScreenProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  safeStyle?: StyleProp<ViewStyle>;
  padded?: boolean;
  edges?: Edge[];
}>;

export function Screen({
  children,
  style,
  safeStyle,
  padded = false,
  edges = ['top', 'left', 'right'],
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const hasTop = edges.includes('top');
  const topInset = hasTop
    ? Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0) + 6
    : 0;

  return (
    <View
      style={[
        styles.safe,
        {
          paddingTop: topInset,
          paddingLeft: edges.includes('left') ? insets.left : 0,
          paddingRight: edges.includes('right') ? insets.right : 0,
          paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
        },
        safeStyle,
      ]}
    >
      <View style={[styles.body, padded && styles.padded, style]}>{children}</View>
    </View>
  );
}

type ScrollProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  safeStyle?: StyleProp<ViewStyle>;
  padded?: boolean;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  bottomInset?: number;
}>;

export function ScreenScroll({
  children,
  style,
  contentContainerStyle,
  safeStyle,
  padded = true,
  edges = ['top', 'left', 'right'],
  refreshing,
  onRefresh,
  keyboardShouldPersistTaps = 'handled',
  bottomInset = 32,
}: ScrollProps) {
  const insets = useSafeAreaInsets();
  const hasTop = edges.includes('top');
  const topInset = hasTop
    ? Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0) + 6
    : 0;

  return (
    <View
      style={[
        styles.safe,
        {
          paddingTop: topInset,
          paddingLeft: edges.includes('left') ? insets.left : 0,
          paddingRight: edges.includes('right') ? insets.right : 0,
          paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
        },
        safeStyle,
      ]}
    >
      <ScrollView
        style={[styles.scroll, style]}
        contentContainerStyle={[
          styles.scrollContent,
          padded && styles.padded,
          { paddingBottom: bottomInset },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        decelerationRate="normal"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              colors={[colors.coral, colors.teal, colors.gold]}
              tintColor={colors.coral}
              progressBackgroundColor="#FFFFFF"
              progressViewOffset={8}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </View>
  );
}

type KeyboardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>;

export function KeyboardScreen({ children, style }: KeyboardProps) {
  return (
    <KeyboardAvoidingView
      style={[styles.flex, style]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  body: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  padded: {
    paddingHorizontal: layout.screenPadding,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  flex: {
    flex: 1,
  },
});
