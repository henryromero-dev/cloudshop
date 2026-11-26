import { Signal, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ShopStore } from '../../../application/state/shop.store';
import { ShopFilter } from '../../../core/model/catalog.model';

/** Query parameters of the shop that narrow the catalog. */
export type FilterParam = 'productName' | 'categoryId' | 'colorId' | 'sizeId' | 'g';

export interface FacetOption {
  value: string;
  /** Text from the catalog; empty when the option is translated through `labelKey`. */
  label: string;
  labelKey?: string;
  hex?: string;
}

export interface Facet {
  param: Exclude<FilterParam, 'productName'>;
  labelKey: string;
  /** Text of the option that removes the filter. */
  anyKey: string;
  options: FacetOption[];
  selected: FacetOption | null;
}

const GENDER_OPTIONS: FacetOption[] = [
  { value: 'M', label: '', labelKey: 'public.shop.gender_men' },
  { value: 'F', label: '', labelKey: 'public.shop.gender_women' },
];

function facet(
  param: Facet['param'],
  labelKey: string,
  options: FacetOption[],
  value: string | null,
  anyKey = 'common.all',
): Facet {
  return {
    param,
    labelKey,
    anyKey,
    options,
    selected: options.find((option) => option.value === value) ?? null,
  };
}

/** The filters picked from a list, with their options and the current choice. Needs an injection context. */
export function injectShopFacets(): Signal<Facet[]> {
  const shop = inject(ShopStore);
  const named = (items: { id: string; name: string }[] | undefined): FacetOption[] =>
    (items ?? []).map((item) => ({ value: item.id, label: item.name }));

  return computed(() => {
    const current: ShopFilter = shop.filter();
    const colors = (shop.colors.value() ?? []).map((color) => ({
      value: color.id,
      label: color.name,
      hex: color.hex,
    }));

    return [
      facet(
        'categoryId',
        'public.shop.category',
        named(shop.categories.value()),
        current.categoryId,
      ),
      facet(
        'g',
        'public.shop.gender',
        GENDER_OPTIONS,
        current.genderCode,
        'public.shop.gender_any',
      ),
      facet('colorId', 'public.shop.color', colors, current.colorId),
      facet('sizeId', 'public.shop.size', named(shop.sizes.value()), current.sizeId),
    ];
  });
}

export const NO_FILTERS: Record<FilterParam, null> = {
  productName: null,
  categoryId: null,
  colorId: null,
  sizeId: null,
  g: null,
};

/** Writes filters or order to the address, which is where the shop reads them from. Goes back to the first page. */
export function injectShopNavigation(): (change: Record<string, string | null>) => void {
  const router = inject(Router);
  return (change) =>
    void router.navigate(['/shop'], {
      queryParams: { ...change, page: null },
      queryParamsHandling: 'merge',
    });
}
