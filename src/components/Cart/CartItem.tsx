import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { CartContext, Product } from '@/stores/CartProvider';
import QuantityChanger from '@/components/UI/QuantityChanger';
import AttributeSwitcher from '@/components/UI/AttributeSwitcher.component';
import { getCurrency, Language } from '@/utils/i18n/config';
import { useI18n } from '@/utils/hooks/useI18n';

interface CartItemProps {
  product: Product;
  onIncreaseQuantity?: (product: Product) => void;
  onDecreaseQuantity?: (product: Product) => void;
  onSetQuantity?: (product: Product, quantity: number) => void;
  onRemoveItem?: (product: Product) => void;
  onVariationChange?: (productName: string) => void;
}

/** ① We now track both the human label and the Woo variation ID */
interface SelVar {
  label: string;
  id: number;
}

const CartItem: React.FC<CartItemProps> = ({
  product,
  onIncreaseQuantity,
  onDecreaseQuantity,
  onSetQuantity,
  onRemoveItem,
  onVariationChange,
}) => {
  const {t} = useI18n();
  const router = useRouter();
  const isKoszykPage = router.pathname === '/koszyk';

  // Użyj waluty zapisanej z produktem (z momentu dodania do koszyka)
  // Fallback na obecne locale jeśli produkt nie ma zapisanej waluty (stare dane)
  const localeCurrency = getCurrency(router?.locale as Language ?? 'pl');
  // WAŻNE: Używamy currencySymbol z produktu, nie z obecnego locale
  // To zapewnia że produkt EN pokazuje € a nie zł po przełączeniu języka
  const displayCurrencySymbol = product.currencySymbol || localeCurrency.symbol;

  /** ② Provider now expects (cartKey, attrName, newValue, newVariationId) */
  const { updateCartVariation } = React.useContext(CartContext);

  const [isModalOpen, setModalOpen] = useState(false);
  const [selectedVariation, setSelectedVariation] = useState<SelVar | null>(
    null,
  );
  /** Track multi-attribute selections */
  const [multiAttrSelections, setMultiAttrSelections] = useState<{ [attrName: string]: string }>({});
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  /** Check if product has multiple attributes per variation */
  const isMultiAttribute = React.useMemo(() => {
    if (!product.baselinker_variations?.length) return false;
    return product.baselinker_variations[0].attributes.length > 1;
  }, [product.baselinker_variations]);

  /** ③ Build a map { attributeName → [ {option, price, id} ] } - with deduplication for multi-attr */
  const variationOptions = React.useMemo(() => {
    if (!product.baselinker_variations) return {};
    const map: {
      [attrName: string]: { option: string; price: number; id: number }[];
    } = {};

    if (isMultiAttribute) {
      // For multi-attribute products, extract unique options per attribute
      product.baselinker_variations.forEach((v) => {
        v.attributes.forEach((attr) => {
          if (!map[attr.name]) map[attr.name] = [];
          // Check if this option already exists for this attribute
          const exists = map[attr.name].some((o) => o.option === attr.option);
          if (!exists) {
            map[attr.name].push({
              option: attr.option,
              price: v.price,
              id: v.id,
            });
          }
        });
      });
    } else {
      // Original logic for single-attribute products
      product.baselinker_variations.forEach((v) => {
        v.attributes.forEach((attr) => {
          if (!map[attr.name]) map[attr.name] = [];
          map[attr.name].push({
            option: attr.option,
            price: v.price,
            id: v.id,
          });
        });
      });
    }
    return map;
  }, [product.baselinker_variations, isMultiAttribute]);

  /** Initialize multi-attribute selections from current product attributes */
  React.useEffect(() => {
    if (isMultiAttribute && product.attributes && isModalOpen) {
      setMultiAttrSelections({ ...product.attributes });
    }
  }, [isMultiAttribute, product.attributes, isModalOpen]);

  /** Find the matching variation ID based on all selected attributes */
  const findMatchingVariationId = React.useCallback((selections: { [attrName: string]: string }): number | null => {
    if (!product.baselinker_variations) return null;

    const matchingVariation = product.baselinker_variations.find((v) => {
      return v.attributes.every((attr) => {
        const selectedValue = selections[attr.name];
        return selectedValue === attr.option;
      });
    });

    return matchingVariation?.id ?? null;
  }, [product.baselinker_variations]);

  /** ④ Called when user clicks “Zapisz” in the modal */
  const handleSaveVariation = (
    attributeName: string,
    newValue: string,
    newVarId: number,
  ) => {
    const fullAttributeName = Object.keys(variationOptions).find(
      (key) =>
        key.trim().toLowerCase().endsWith(attributeName.trim().toLowerCase()) ||
        key.trim().toLowerCase() === attributeName.trim().toLowerCase(),
    );
    if (!fullAttributeName) return;

    updateCartVariation(
      product.cartKey,
      fullAttributeName,
      newValue,
      newVarId, // ← pass the chosen variation ID
    );
  };

  /* ---------- RENDER ---------- */
  return (
    <>
      {/* Desktop row */}
      <div className="border-b border-[#DAD3C8] p-[5px]">
        <div className="hidden md:flex items-center justify-between w-full">
          <div className="flex items-center w-[55%]">
            <div className="w-[90px] h-[90px] relative rounded-[24px] overflow-hidden">
              <Image
                src={product.image as string}
                alt={product.name}
                fill
                style={{ objectFit: 'cover' }}
                className="rounded-md"
              />
            </div>
            <div className="ml-4">
              <h3 className="text-base font-semibold text-neutral-darkest w-full break-words">
                {product.name}
              </h3>

              {/* attributes */}
              {product.attributes &&
                Object.entries(product.attributes).map(([name, value]) => {
                  if (!variationOptions[name]) return null;
                  return (
                    <div key={name} className="mt-3 flex flex-wrap items-center">
                      <p className="font-light text-neutral-dark mr-4">
                        {name.replace(/^Atrybut produktu:\s*/, '')}:{' '}
                        <span className="font-light">
                          {selectedVariation?.label ?? String(value)}
                        </span>
                      </p>
                      <button
                        className="font-light text-black underline flex items-center hover:text-gray-800 transition"
                        onClick={() => setModalOpen(true)}
                      >
                        {t.common.edit}
                        <img
                          src="/icons/edit.svg"
                          alt="Edit Icon"
                          className="w-4 h-4 ml-1"
                        />
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>

          {onIncreaseQuantity && onDecreaseQuantity && (
            <div className="w-1/5 flex justify-center">
              <QuantityChanger
                quantity={product.qty}
                onIncrease={() => onIncreaseQuantity(product)}
                onDecrease={() => onDecreaseQuantity(product)}
                onChange={
                  onSetQuantity
                    ? (quantity) => onSetQuantity(product, quantity)
                    : undefined
                }
              />
            </div>
          )}

          <div className="w-1/5 flex flex-col items-end">
            <p className="text-xl font-bold text-neutral-darkest">
              {product.totalPrice.toFixed(2).replace('.', ',')} {displayCurrencySymbol}
            </p>
          </div>

          {onRemoveItem && (
            <div className="w-1/5 flex justify-center">
              <button
                className="text-red-500 hover:text-red-700"
                onClick={() => onRemoveItem(product)}
              >
                <img src="/icons/trash.svg" alt="Remove Icon" className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>

        {/* Mobile card */}
        <div className="block md:hidden flex items-center justify-between w-full">
          <div className="flex-shrink-0">
            <div className="w-[75px] h-[75px] relative rounded-[12px] overflow-hidden">
              <Image
                src={product.image as string}
                alt={product.name}
                fill
                style={{ objectFit: 'cover' }}
                className="rounded-md"
              />
            </div>
          </div>
          <div className="flex-1 px-3">
            <h3 className="text-sm font-semibold text-neutral-darkest">
              {product.name}
            </h3>
            <div className="mt-1">
              <QuantityChanger
                quantity={product.qty}
                onIncrease={() =>
                  onIncreaseQuantity && onIncreaseQuantity(product)
                }
                onDecrease={() =>
                  onDecreaseQuantity && onDecreaseQuantity(product)
                }
                onChange={
                  onSetQuantity
                    ? (quantity) => onSetQuantity(product, quantity)
                    : undefined
                }
                className={isKoszykPage ? 'w-[130px] p-0' : undefined}
              />
            </div>
            <div className="mt-1">
              {product.attributes &&
                Object.entries(product.attributes).length > 0 && (
                  <p className="text-xs text-neutral-dark">
                    {Object.entries(product.attributes)[0][0].replace(
                      /^Atrybut produktu:\s*/,
                      '',
                    )}
                    : {selectedVariation?.label ??
                      Object.entries(product.attributes)[0][1]}
                  </p>
                )}
            </div>
          </div>
          <div className="flex flex-col items-end">
            <p className="text-sm font-bold text-neutral-darkest">
              {product.totalPrice.toFixed(2).replace('.', ',')} {displayCurrencySymbol}
            </p>
            <button
              onClick={() => setModalOpen(true)}
              className="text-xs text-black underline mt-1 flex items-center"
            >
              {t.common.edit}
              <img
                src="/icons/edit.svg"
                alt="Edit Icon"
                className="w-3 h-3 ml-1"
              />
            </button>
            {onRemoveItem && (
              <button
                className="text-red-500 hover:text-red-700 mt-6"
                onClick={() => onRemoveItem(product)}
              >
                <img
                  src="/icons/trash.svg"
                  alt="Remove Icon"
                  className="w-4 h-4"
                />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[#36313266] flex items-center justify-center z-50">
          <div
            className="bg-[#FAF7F5] mx-4 md:mx-0 px-[48px] py-[40px] w-full max-w-[650px] rounded-[24px] relative shadow-lg transition-all duration-300 ease-in-out"
            style={{ maxHeight: 'auto', overflowY: 'auto' }}
          >
            <button
              className="absolute top-4 right-4 text-black text-2xl font-bold"
              onClick={() => setModalOpen(false)}
            >
              &times;
            </button>

            <h3 className="text-[24px] font-semibold text-[#1C1C1C] mb-[24px]">
              {t.cart.editVariation}
            </h3>
            <p className="text-neutral-darkest font-light text-base mb-[40px]">
              {t.cart.variationNote}
            </p>

            {/* One dropdown per attribute (usually only “Rozstaw”) */}
            {Object.entries(variationOptions).map(([attrName, options]) => (
              <div key={attrName} className="mb-4" ref={dropdownRef}>
                <label className="text-[#1C1C1C] text-base font-light mb-[16px] px-[16px] block flex items-center">
                  {attrName.replace(/^Atrybut produktu:\s*/, '')}
                </label>

                <AttributeSwitcher
                  isCartPage
                  attributeName={attrName}
                  options={
                    isMultiAttribute
                      ? options.map((opt) => opt.option)
                      : options.map((opt) => `${opt.option} | ${opt.price.toFixed(2)} ${displayCurrencySymbol}`)
                  }
                  selectedValue={
                    isMultiAttribute
                      ? (multiAttrSelections[attrName] ?? product.attributes?.[attrName]) ?? null
                      : (selectedVariation?.label ?? product.attributes?.[attrName]) ?? null
                  }
                  onAttributeChange={(attribute, newValue) => {
                    if (isMultiAttribute) {
                      const bare = newValue.split(' | ')[0];
                      setMultiAttrSelections((prev) => ({
                        ...prev,
                        [attribute]: bare,
                      }));
                    } else {
                      const bare = newValue.split(' | ')[0];
                      const varId =
                        variationOptions[attribute]?.find(
                          (o) => o.option === bare,
                        )?.id ?? 0;
                      setSelectedVariation({ label: bare, id: varId });
                    }
                  }}
                />
              </div>
            ))}

            <div className="flex justify-between items-center mt-[48px] mb-[8px] gap-4">
              <button
                className="w-1/2 py-3 text-black border border-black rounded-full text-base font-light hover:bg-gray-100 transition"
                onClick={() => setModalOpen(false)}
              >
                {t.common.cancel}
              </button>
              <button
                className={`w-1/2 py-3 text-white rounded-full text-base font-light transition ${(isMultiAttribute ? Object.keys(multiAttrSelections).length > 0 : selectedVariation)
                    ? 'bg-[#1C1C1C] hover:bg-black cursor-pointer'
                    : 'bg-[#B2B0B1] cursor-not-allowed'
                  }`}
                disabled={isMultiAttribute ? Object.keys(multiAttrSelections).length === 0 : !selectedVariation}
                onClick={() => {
                  if (isMultiAttribute) {
                    // For multi-attribute products: find the variation matching all selections
                    const matchingVarId = findMatchingVariationId(multiAttrSelections);
                    if (matchingVarId) {
                      const firstAttr = Object.keys(variationOptions)[0];
                      handleSaveVariation(
                        firstAttr,
                        multiAttrSelections[firstAttr] || '',
                        matchingVarId,
                      );
                      setModalOpen(false);
                      if (onVariationChange) {
                        onVariationChange(product.name);
                      }
                    }
                  } else if (selectedVariation) {
                    const firstAttr = Object.keys(variationOptions)[0];
                    handleSaveVariation(
                      firstAttr,
                      selectedVariation.label,
                      selectedVariation.id,
                    );
                    setModalOpen(false);
                    if (onVariationChange) {
                      onVariationChange(product.name);
                    }
                  }
                }}
              >
                {t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CartItem;