import { Pressable, StyleSheet, View } from 'react-native';

import type { Product } from '@/api/types';
import { ProductArtwork } from '@/components/product/ProductArtwork';
import { AppText } from '@/components/ui/AppText';
import { cleanProductName } from '@/lib/products';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export function ProductCard({
  product,
  onPress,
}: {
  product: Product;
  onPress: () => void;
  serverCount?: number;
}) {
  const cleanName = cleanProductName(product.name);
  const cleanCat = cleanProductName(product.category);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${cleanName}, ${cleanCat}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.iconContainer}>
        <ProductArtwork product={product} size={22} cornerRadius={6} />
      </View>

      <View style={styles.content}>
        <AppText
          variant="titleSmall"
          numberOfLines={2}
          ellipsizeMode="tail"
          style={styles.name}
        >
          {cleanName}
        </AppText>

        <AppText
          variant="labelSmall"
          color={colors.muted}
          numberOfLines={1}
          ellipsizeMode="tail"
          style={styles.category}
        >
          {cleanCat}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md + 2,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm + 2,
    alignItems: 'center',
    gap: spacing.sm + 1,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F6F2FF',
    borderWidth: 1,
    borderColor: '#E8DEF8',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  name: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
  },
  category: {
    fontSize: 10,
    lineHeight: 13,
  },
});
