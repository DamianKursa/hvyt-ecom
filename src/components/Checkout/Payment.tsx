import React, { useEffect, useState } from 'react';
import { useI18n } from '@/utils/hooks/useI18n';
import { ShippingMethod } from '@/types/checkout';
import { isPolandCountryCode } from '@/utils/countryCode';
import { isInventoryNoticeActive } from '@/utils/inventoryNotice';
import InputRadio from '@/components/Input/InputRadio';

interface PaymentProps {
  paymentMethod: string;
  setPaymentMethod: React.Dispatch<React.SetStateAction<string>>;
  shippingMethod: ShippingMethod;
  deliveryCountryCode: string;
}

interface PaymentMethod {
  id: string;
  title: string;
  enabled: boolean;
}

const COD_METHOD_ID = 'cod';
const STRIPE_METHOD_ID = 'stripe';
const PROFORMA_METHOD_ID = 'bacs';
const PAYNOW_PAYWALL_ID = 'pay_by_paynow_pl_paywall';
const PAYNOW_PBL_ID = 'pay_by_paynow_pl_pbl';
const PAYNOW_GATEWAY_IDS = [PAYNOW_PAYWALL_ID, PAYNOW_PBL_ID] as const;
const ONLINE_TRANSFER_METHOD_IDS = [
  ...PAYNOW_GATEWAY_IDS,
  'przelewy24',
  'p24-online-payments',
] as const;

/** Prefer PBL (Pay-By-Link); fallback to paywall if PBL is not available. */
const pickPaynowMethod = (
  methods: PaymentMethod[],
): PaymentMethod | undefined =>
  methods.find((method) => method.id === PAYNOW_PBL_ID) ??
  methods.find((method) => method.id === PAYNOW_PAYWALL_ID);

const pickOnlineTransferMethod = (
  methods: PaymentMethod[],
): PaymentMethod | undefined =>
  pickPaynowMethod(methods) ??
  methods.find((entry) =>
    ONLINE_TRANSFER_METHOD_IDS.includes(
      entry.id as (typeof ONLINE_TRANSFER_METHOD_IDS)[number],
    ),
  );

const paymentIcons: Record<string, string> = {
  [PAYNOW_PAYWALL_ID]: '/icons/paynow.png',
  [PAYNOW_PBL_ID]: '/icons/paynow.png',
  [STRIPE_METHOD_ID]: '/icons/stripe.png',
};

const Payment: React.FC<PaymentProps> = ({
  paymentMethod,
  setPaymentMethod,
  shippingMethod,
  deliveryCountryCode,
}) => {
  const { t, language } = useI18n();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Shipping method mapping (adjust if needed)
  // const shippingMethodMapping: Record<string, string> = {
  //   '1': 'kurier_gls',
  //   '3': 'kurier_gls_pobranie',
  //   '13': 'paczkomaty_inpost',
  //   '11': 'kurier_gls_zagranica',
  //   kurier_gls_pobranie: 'kurier_gls_pobranie', // For safety
  // };

  // Fetch payment methods on component mount, with auto-retry if error occurs
  useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`/api/payment?lang=${language}`);
        if (!response.ok) {
          throw new Error(t.checkout.payment.errorLoading);
        }
        const data = await response.json();
        
        setPaymentMethods(data);
      } catch (err) {
        console.error('Error fetching payment methods:', err);
        setError(t.checkout.payment.retryMessage);
        setTimeout(() => {
          fetchPaymentMethods();
        }, 5000);
      } finally {
        setLoading(false);
      }
    };

    fetchPaymentMethods();
  }, [language, t]);

  const getShippingTitle = () =>
    Object.keys(shippingMethod).length !== 0
      ? shippingMethod.title.toLowerCase()
      : '';

  const isInventoryCodCheckout = () =>
    isInventoryNoticeActive(language) && isPolandCountryCode(deliveryCountryCode);

  const resolveDefaultPaymentMethodId = (): string | null => {
    const shippingTitle = getShippingTitle();
    if (!shippingTitle) return null;

    if (isInventoryCodCheckout() || shippingTitle === 'kurier gls pobranie') {
      return COD_METHOD_ID;
    }

    if (language === 'en') {
      return STRIPE_METHOD_ID;
    }

    if (!isPolandCountryCode(deliveryCountryCode)) {
      return pickOnlineTransferMethod(paymentMethods)?.id ?? PAYNOW_PBL_ID;
    }

    const proforma = paymentMethods.find((method) => {
      const id = String(method.id || '').toLowerCase();
      return id === PROFORMA_METHOD_ID || id.includes(PROFORMA_METHOD_ID);
    });
    return pickPaynowMethod(paymentMethods)?.id ?? proforma?.id ?? PAYNOW_PBL_ID;
  };

  const getFilteredPaymentMethods = () => {
    const shippingTitle = getShippingTitle();
    if (shippingTitle === '') {
      return [] as PaymentMethod[];
    }

    if (isInventoryCodCheckout() || shippingTitle === 'kurier gls pobranie') {
      return paymentMethods
        .filter((method) => method.id === COD_METHOD_ID)
        .map((method) =>
          isInventoryCodCheckout() ? { ...method, title: 'Za pobraniem' } : method,
        );
    }

    if (language === 'en') {
      return paymentMethods.filter((method) => method.id === STRIPE_METHOD_ID);
    }

    if (!isPolandCountryCode(deliveryCountryCode)) {
      const onlineTransfer = pickOnlineTransferMethod(paymentMethods);
      return onlineTransfer ? [onlineTransfer] : [];
    }

    // For PL deliveries, allow both:
    // - paynow (current behavior)
    // - bacs as "Faktura proforma" (except "kurier gls pobranie", handled above)
    const paynow = pickPaynowMethod(paymentMethods);
    const proforma = paymentMethods.find((method) => {
      const id = String(method.id || '').toLowerCase();
      return id === PROFORMA_METHOD_ID || id.includes(PROFORMA_METHOD_ID);
    });

    const methods: PaymentMethod[] = [];
    if (paynow) methods.push(paynow);
    if (proforma) methods.push(proforma);
    return methods;
  };

  const availableMethods = getFilteredPaymentMethods();

  useEffect(() => {
    const defaultMethodId = resolveDefaultPaymentMethodId();
    if (defaultMethodId) {
      setPaymentMethod(defaultMethodId);
    }
  }, [shippingMethod, deliveryCountryCode, language, paymentMethods, setPaymentMethod]);

  if (loading) {
    return <p>{t.checkout.payment.loading}</p>;
  }

  if (error) {
    return <p className="text-red-500">{error}</p>;
  }

  return (
    <div>
      <h2 className="text-[20px] font-bold mb-6 text-neutral-darkest">
        {availableMethods.length > 1 ? t.checkout.payment.title : t.checkout.payment.payment}
      </h2>
      {availableMethods.length > 0 ? (
        <div>
          {availableMethods.map((method) => (
            <div
              key={method.id}
              className={`grid grid-cols-[1fr_auto] sm:grid-cols-[80%_20%] items-center py-[16px] border-b ${paymentMethod === method.id
                  ? 'border-dark-pastel-red'
                  : 'border-beige-dark'
                }`}
            >
              <InputRadio
                name="payment-method"
                value={method.id}
                label={method.title}
                currentValue={paymentMethod}
                onChange={setPaymentMethod}
                className="min-w-0"
              />
              {paymentIcons[method.id] && (
                <div className="flex justify-start w-full">
                  <img
                    src={paymentIcons[method.id]}
                    alt={`${method.title} Icon`}
                    className="w-[55px] sm:w-[65px] h-auto"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-red-500 mt-4">
          {t.checkout.payment.noMethods}
        </p>
      )}
    </div>
  );
};

export default Payment;