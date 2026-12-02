import { NextApiRequest, NextApiResponse } from 'next';
import { AxiosError } from 'axios';
import { getCurrencySlugByLocale } from '@/config/currencies';
import { createApiClient } from '@/utils/api/http';
import { getUserIdFromJwt } from '@/utils/auth/jwt';
import {
  findUnavailableOrderItems,
  OrderLineForStock,
  stockFromWooVariation,
  StockProduct,
  UnavailableOrderItem,
} from '@/lib/orderStock';

const WooCommerceAPI = createApiClient({
  baseURL: process.env.REST_API,
  auth: {
    username: process.env.WC_CONSUMER_KEY || '',
    password: process.env.WC_CONSUMER_SECRET || '',
  },
});

interface OrderMeta {
  key: string;
  value: string;
}

interface OrderData {
  payment_method: string;
  payment_method_title: string;
  set_paid: boolean;
  billing: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    company?: string;
    vat_number?: string;
    address_1: string;
    address_2?: string;
    city: string;
    postcode: string;
    country: string;
  };
  shipping: {
    first_name: string;
    last_name: string;
    address_1: string;
    address_2?: string;
    city: string;
    postcode: string;
    country: string;
  };
  shipping_lines: {
    method_id: string;
    method_title: string;
    total: string;
  }[];
  line_items: {
    product_id: number;
    variation_id?: number;
    quantity: number;
    subtotal: string;
    total: string;
    meta_data?: { key: string; value: string }[];
  }[];
  customer_note?: string;
  customer_id?: number;
  lang?: string;
  meta_data?: OrderMeta[];
}

const MAILCHIMP_SUBSCRIBED_META_KEY = 'mailchimp_woocommerce_is_subscribed';

async function loadProductsForStockCheck(
  lines: OrderLineForStock[],
  lang?: string,
): Promise<StockProduct[]> {
  const ids = Array.from(
    new Set(
      lines
        .map((line) => Number(line.product_id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  );
  if (!ids.length) return [];

  // Nie używać GET /products?include=. Przy WPML to zapytanie podmienia ID
  // tłumaczenia (np. EN 7582159 → PL 133232). Potem lookup po ID z koszyka
  // pudłuje i zamówienie jest odrzucane, choć stan jest.
  const params: Record<string, string | number> = { ts: Date.now() };
  if (lang === 'pl' || lang === 'en') {
    params.lang = lang;
    params.currency = getCurrencySlugByLocale(lang);
  }

  const products = await Promise.all(
    ids.map(async (id) => {
      try {
        const response = await WooCommerceAPI.get(`/products/${id}`, { params });
        return response.data as StockProduct;
      } catch (error) {
        const status = (error as AxiosError)?.response?.status;
        if (status === 404) return null;
        throw error;
      }
    }),
  );

  return products.filter((product): product is StockProduct => product !== null);
}

async function stockFromVariation(
  productId: number,
  variationId: number,
): Promise<number | null | undefined> {
  try {
    const response = await WooCommerceAPI.get(
      `/products/${productId}/variations/${variationId}`,
      { params: { ts: Date.now() } },
    );
    return stockFromWooVariation(response.data || {});
  } catch (error) {
    const status = (error as AxiosError)?.response?.status;
    if (status === 404) return undefined;
    throw error;
  }
}

async function rejectIfOutOfStock(
  lines: OrderLineForStock[],
  lang?: string,
): Promise<UnavailableOrderItem[] | null> {
  const products = await loadProductsForStockCheck(lines, lang);
  const { unavailable, needsVariationLookup } = findUnavailableOrderItems(lines, products);
  const blocked = [...unavailable];

  for (const demand of needsVariationLookup) {
    if (!demand.variationId) {
      blocked.push({
        product_id: demand.productId,
        name: `#${demand.productId}`,
        requested: demand.quantity,
        available: 0,
      });
      continue;
    }

    const available = await stockFromVariation(demand.productId, demand.variationId);
    if (available === null) continue;
    if (typeof available === 'number' && demand.quantity <= available && available > 0) {
      continue;
    }

    const product = products.find((item) => Number(item.id) === demand.productId);
    blocked.push({
      product_id: demand.productId,
      variation_id: demand.variationId,
      name: product?.name || `#${demand.productId}`,
      requested: demand.quantity,
      available: available ?? 0,
    });
  }

  return blocked;
}

function isMailchimpSubscribed(metaData?: OrderMeta[]): boolean {
  const meta = metaData?.find((item) => item.key === MAILCHIMP_SUBSCRIBED_META_KEY);
  return meta?.value === '1' || meta?.value === 'true';
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const orderData: OrderData = req.body;

  if (!orderData.payment_method || !orderData.billing || !orderData.shipping || !orderData.shipping_lines || !orderData.line_items) {

    return res.status(400).json({ error: 'Missing required order data' });
  }

  // Logged-in checkout: always take customer_id from the JWT session cookie.
  // Client state can miss user.id after login, which used to create a guest order.
  const sessionCustomerId = getUserIdFromJwt(req.cookies?.token);
  if (sessionCustomerId) {
    orderData.customer_id = sessionCustomerId;
  }

  if (orderData.customer_id) {
    try {
      await WooCommerceAPI.get(`/customers/${orderData.customer_id}`);
    } catch (error) {
      return res.status(400).json({ error: 'Invalid or non-existent customer_id' });
    }
  } else {
    console.warn('⚠️ No customer_id provided. This order will be processed as a guest.');
  }

  const stockLines: OrderLineForStock[] = orderData.line_items.map((item) => ({
    product_id: Number(item.product_id),
    variation_id: item.variation_id ? Number(item.variation_id) : undefined,
    quantity: Number(item.quantity),
    meta_data: item.meta_data,
  }));

  if (
    stockLines.some(
      (line) =>
        !Number.isInteger(line.product_id) ||
        line.product_id <= 0 ||
        !Number.isFinite(line.quantity) ||
        line.quantity <= 0,
    )
  ) {
    return res.status(400).json({ error: 'Invalid line item' });
  }

  let unavailable: UnavailableOrderItem[] | null;
  try {
    unavailable = await rejectIfOutOfStock(stockLines, orderData.lang);
  } catch (error) {
    console.error('❌ Stock check failed:', error);
    return res.status(503).json({
      error: 'stock_check_failed',
    });
  }

  if (unavailable && unavailable.length > 0) {
    console.warn('Order blocked, insufficient stock:', unavailable);
    return res.status(409).json({
      error: 'out_of_stock',
      items: unavailable,
    });
  }

  try {
    const response = await WooCommerceAPI.post('/orders', orderData);

    const createdOrder = response.data;

    // Keep logged-in customer meta in sync so Mailchimp for WooCommerce can subscribe them
    if (isMailchimpSubscribed(orderData.meta_data) && createdOrder.customer_id) {
      try {
        await WooCommerceAPI.put(`/customers/${createdOrder.customer_id}`, {
          meta_data: [
            {
              key: MAILCHIMP_SUBSCRIBED_META_KEY,
              value: '1',
            },
          ],
        });
      } catch (customerMetaError) {
        console.error(
          '⚠️ Failed to update Mailchimp subscription meta on customer:',
          customerMetaError,
        );
      }
    }

    res.status(200).json({
      id: createdOrder.id,
      order_key: createdOrder.order_key,
      payment_url: createdOrder.payment_url || null,
      status: createdOrder.status,
      total: createdOrder.total,
      currency: createdOrder.currency,
      customer_id: createdOrder.customer_id || null,
    });
  } catch (err: unknown) {
    const error = err as AxiosError<any>;
    const status = error.response?.status || 500;
    const data = error.response?.data;
    console.error('❌ Woo create order failed:', { status, data, message: error.message });
    res.status(500).json({
      error: 'Failed to create order',
      details: data || error.message,
    });
  }
}
