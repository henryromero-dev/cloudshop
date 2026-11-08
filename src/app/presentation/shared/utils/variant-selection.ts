import { computed, linkedSignal } from '@angular/core';
import { Color, Product, Size, Variant } from '../../../core/model/catalog.model';
import { finalPrice, grossPrice } from '../../../core/model/pricing';

/**
 * How a customer picks one variant of a product: first a color, then a size of that color. Shared by the product card
 * and the product page so both behave the same way.
 *
 * The first color is chosen at the start, and the first size of the chosen color; changing the color goes back to the
 * first size it has. A `preferred` variant (for example the one picked on the card before opening the page) is where
 * the choice starts, and a size is kept when the new color has it.
 */
export function createVariantSelection(
  /** Any signal (or function reading signals) that gives the product; `null` while it is not loaded. */
  product: () => Product | null | undefined,
  preferredVariantId: () => string | null | undefined = () => null,
) {
  /** Only variants that can be sold are offered. */
  const activeVariants = computed<Variant[]>(() => product()?.variants.filter((variant) => variant.active) ?? []);
  const preferred = computed(() => activeVariants().find((variant) => variant.id === preferredVariantId()) ?? null);

  const colorOptions = computed(() => {
    const colors = new Map<string, Color>();
    for (const variant of activeVariants()) {
      if (variant.color && !colors.has(variant.color.id)) {
        colors.set(variant.color.id, variant.color);
      }
    }
    return [...colors.values()];
  });

  const selectedColorId = linkedSignal<{ options: Color[]; preferred: Variant | null }, string | null>({
    source: () => ({ options: colorOptions(), preferred: preferred() }),
    computation: ({ options, preferred: start }) => start?.color?.id ?? options[0]?.id ?? null,
  });

  const variantsOfColor = computed(() =>
    activeVariants().filter((variant) => !selectedColorId() || variant.color?.id === selectedColorId()),
  );

  const sizeOptions = computed(() => {
    const sizes = new Map<string, Size>();
    for (const variant of variantsOfColor()) {
      if (variant.size && !sizes.has(variant.size.id)) {
        sizes.set(variant.size.id, variant.size);
      }
    }
    return [...sizes.values()];
  });

  const selectedSizeId = linkedSignal<{ options: Size[]; preferred: Variant | null }, string | null>({
    source: () => ({ options: sizeOptions(), preferred: preferred() }),
    computation: ({ options, preferred: start }) =>
      start?.size && options.some((size) => size.id === start.size?.id) ? start.size.id : (options[0]?.id ?? null),
  });

  const selectedVariant = computed(() => {
    const candidates = variantsOfColor();
    return candidates.find((variant) => variant.size?.id === selectedSizeId()) ?? candidates[0] ?? null;
  });

  return {
    colorOptions,
    selectedColorId,
    sizeOptions,
    selectedSizeId,
    selectedVariant,
    image: computed(() => selectedVariant()?.image ?? product()?.mainImage ?? ''),
    price: computed(() => {
      const variant = selectedVariant();
      return variant ? finalPrice(variant) : 0;
    }),
    originalPrice: computed(() => {
      const variant = selectedVariant();
      return variant ? grossPrice(variant) : 0;
    }),
    discount: computed(() => selectedVariant()?.discount ?? 0),
    stock: computed(() => selectedVariant()?.stock ?? 0),
    inStock: computed(() => (selectedVariant()?.stock ?? 0) > 0),
  };
}

export type VariantSelection = ReturnType<typeof createVariantSelection>;
