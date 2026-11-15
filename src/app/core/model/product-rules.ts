export type ProductIssue = 'variant_required' | 'main_variant_active';

/** The texts that say what is wrong with each. */
export const PRODUCT_ISSUE_KEYS: Record<ProductIssue, string> = {
  variant_required: 'backoffice.product.variant_required',
  main_variant_active: 'backoffice.product.main_variant_active',
};

/**
 * What stops a product from being saved, besides its own fields: the API refuses a product with no variant, and one
 * that is published while its main variant (the first) is not active. Mirrors the API's rules (`variant_required` and
 * `main_variant_inactive`), which are what decide.
 */
export function productIssues(product: { published: boolean; variants: readonly { active: boolean }[] }): ProductIssue[] {
  if (product.variants.length === 0) {
    return ['variant_required'];
  }
  return product.published && !product.variants[0].active ? ['main_variant_active'] : [];
}
