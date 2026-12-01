import { dropdownOption } from "@/types/filters";

export const getSortingOptions = (t: any): dropdownOption[] => [
    {key: 'newest', label: t.filters.newest},
    {key: 'pricehigh', label: t.filters.highestPrice},
    {key: 'pricelow', label: t.filters.lowestPrice},
  ];