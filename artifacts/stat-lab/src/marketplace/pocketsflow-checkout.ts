import { Pocketsflow } from "pocketsflow";
import type { CartItem } from "./types";



const PF_MODE = import.meta.env.VITE_PAYMENTS_MODE;

let DEFAULT_API_KEY: string = String(import.meta.env.VITE_PF_TEST_PAYMENTS_API_KEY);

if (PF_MODE !== 'test') {
    DEFAULT_API_KEY = String(import.meta.env.VITE_PF_LIVE_PAYMENTS_API_KEY);
}

const BACKEND_SUCCESS_URL = String(import.meta.env.VITE_PF_SUCCESS_CALLBACK_BACKEND);
const FRONTEND_SUCCESS_URL = String(import.meta.env.VITE_PF_SUCCESS_URL_FRONTEND);
const DEFAULT_ERROR_URL = String(import.meta.env.VITE_DEFAULT_ERROR_URL);

function env(name: string, fallback: string) {
  const value = import.meta.env[name];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export async function startPocketsflowCheckout(
  cartItems: CartItem[],
  options?: { customerEmail?: string | null },
) {
  const total = cartItems.reduce((sum, item) => sum + item.price, 0);
  if (total <= 0) {
    throw new Error("Add a paid item before starting Pocketsflow checkout.");
  }

  const apiKey = DEFAULT_API_KEY;
  const successUrl = FRONTEND_SUCCESS_URL;
  const cancelUrl = DEFAULT_ERROR_URL;

  const pf = new Pocketsflow({ apiKey });
  const checkoutId = crypto.randomUUID().slice(0, 8);
  const metadata: Record<string, unknown> = {
    checkoutId : checkoutId,
    amount: total,
    item_count: cartItems.length,
    items: cartItems.map((item) => ({
      id: item.serviceId,
      price: item.price,
      period: item.period
    })),
  };

  console.log(JSON.stringify(metadata, null, 2));

  const subscription = await pf.subscriptionOffers.create({
    frequency: "monthly",
    name: `IFRS Metrics subscription ${checkoutId}`,
    price: total,
    callbackUrl: BACKEND_SUCCESS_URL,
  });

  const productId = subscription._id;
  if (!productId) {
    throw new Error("Pocketsflow did not return a subscription offer id.");
  }

  const checkoutWindow = window.open("", "_blank");
  const session = await pf.checkout.create({
    productId,
    cancelUrl,
    successUrl,
    customerEmail: options?.customerEmail || undefined,
    metadata,
  });

  if (!session?.url) {
    checkoutWindow?.close();
    throw new Error("Pocketsflow did not return a checkout URL.");
  }

  if (checkoutWindow) {
    checkoutWindow.location.href = session.url;
  } else {
    window.location.href = session.url;
  }
}
