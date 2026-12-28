import SSLCommerzPayment from "sslcommerz-lts";

import config from "../../../config/env.ts";

export interface SslCommerzInitInput {
  orderNumber: string;
  tranId: string;
  amountPoisha: number;
  itemCount: number;
  productName: string;
  customerName: string;
  customerEmail: string;
}

export interface SslCommerzValidation {
  status: string;
  tranId: string;
  valId: string;
  amount: string;
  currency: string;
  bankTransactionId: string | null;
}

const REQUEST_TIMEOUT_MS = 15_000;

function gatewayBaseUrl(): string {
  return config.SSLCOMMERZ_STORE_IS_LIVE
    ? "https://securepay.sslcommerz.com"
    : "https://sandbox.sslcommerz.com";
}

function isSslCommerzUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "sslcommerz.com" ||
        url.hostname.endsWith(".sslcommerz.com"))
    );
  } catch {
    return false;
  }
}

function withTimeout<T>(promise: Promise<T>, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), REQUEST_TIMEOUT_MS);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer) {
      clearTimeout(timer);
    }
  });
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

export async function initiateSslCommerzPayment(
  input: SslCommerzInitInput,
): Promise<{ gatewayUrl: string }> {
  const serverBaseUrl = config.BETTER_AUTH_URL;
  const customerName = truncate(input.customerName.trim() || "PixelMart Buyer", 100);
  const customerEmail = input.customerEmail.trim() || "buyer@pixelmart.local";

  const sslcz = new SSLCommerzPayment(
    config.SSLCOMMERZ_STORE_ID,
    config.SSLCOMMERZ_STORE_PASS,
    config.SSLCOMMERZ_STORE_IS_LIVE,
  );

  const response = await withTimeout(
    sslcz.init({
      total_amount: (input.amountPoisha / 100).toFixed(2),
      currency: "BDT",
      tran_id: input.tranId,
      success_url: `${serverBaseUrl}/api/payments/success`,
      fail_url: `${serverBaseUrl}/api/payments/fail`,
      cancel_url: `${serverBaseUrl}/api/payments/cancel`,
      ipn_url: `${serverBaseUrl}/api/payments/ipn`,
      shipping_method: "NO",
      num_of_item: input.itemCount,
      product_name: truncate(input.productName, 250),
      product_category: "Digital Products",
      product_profile: "non-physical-goods",
      emi_option: 0,
      cus_name: customerName,
      cus_email: customerEmail,
      cus_add1: "N/A",
      cus_add2: "N/A",
      cus_city: "Dhaka",
      cus_state: "Dhaka",
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: "01700000000",
      ship_name: customerName,
      ship_add1: "N/A",
      ship_add2: "N/A",
      ship_city: "Dhaka",
      ship_state: "Dhaka",
      ship_postcode: "1000",
      ship_country: "Bangladesh",
      value_a: input.orderNumber,
    }),
    "SSLCOMMERZ initiation timed out",
  );

  if (response instanceof Error) {
    throw new Error("SSLCOMMERZ initiation failed");
  }

  const gatewayUrl = readText(response.GatewayPageURL);
  if (response.status !== "SUCCESS" || !isSslCommerzUrl(gatewayUrl)) {
    throw new Error("SSLCOMMERZ did not return a valid gateway URL");
  }

  return { gatewayUrl };
}

/**
 * Verifies a payment with SSLCOMMERZ's validation API using server-only
 * credentials. Throws on transport/server errors so callbacks can be retried.
 */
export async function validateSslCommerzPayment(
  valId: string,
): Promise<SslCommerzValidation> {
  const params = new URLSearchParams({
    val_id: valId,
    store_id: config.SSLCOMMERZ_STORE_ID,
    store_passwd: config.SSLCOMMERZ_STORE_PASS,
    format: "json",
    v: "1",
  });

  const response = await fetch(
    `${gatewayBaseUrl()}/validator/api/validationserverAPI.php?${params.toString()}`,
    {
      method: "GET",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    throw new Error("SSLCOMMERZ validation request failed");
  }

  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) {
    throw new Error("Invalid SSLCOMMERZ validation response");
  }

  const record = payload as Record<string, unknown>;
  const bankTransactionId = readText(record.bank_tran_id);

  return {
    status: readText(record.status),
    tranId: readText(record.tran_id),
    valId: readText(record.val_id),
    amount: readText(record.amount),
    currency: readText(record.currency),
    bankTransactionId: bankTransactionId
      ? truncate(bankTransactionId, 100)
      : null,
  };
}
