import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const razorpayWebhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "";
const resendApiKey = Deno.env.get("RESEND_API_KEY") || "";
const adminEmail = Deno.env.get("ADMIN_EMAIL") || "";
const resendFrom = Deno.env.get("RESEND_FROM") || "";

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false }
});

const toHex = (buffer: ArrayBuffer) => {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

const computeSignature = async (secret: string, body: ArrayBuffer) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, body);
  return toHex(signature);
};

const sendAdminEmail = async (payload: {
  subject: string;
  html: string;
}) => {
  if (!resendApiKey || !adminEmail || !resendFrom) {
    console.warn("Resend not configured; skipping admin email.");
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: resendFrom,
      to: adminEmail,
      subject: payload.subject,
      html: payload.html
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Resend email failed:", errorText);
  }
};

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  if (!supabaseUrl || !supabaseServiceRoleKey || !razorpayWebhookSecret) {
    return new Response("Server not configured", { status: 500 });
  }

  const signatureHeader = req.headers.get("x-razorpay-signature") || "";
  if (!signatureHeader) {
    return new Response("Missing signature", { status: 400 });
  }

  const rawBody = await req.arrayBuffer();
  const expectedSignature = await computeSignature(razorpayWebhookSecret, rawBody);

  if (expectedSignature !== signatureHeader) {
    return new Response("Invalid signature", { status: 401 });
  }

  const payloadText = new TextDecoder().decode(rawBody);
  let payload: any;
  try {
    payload = JSON.parse(payloadText);
  } catch (error) {
    console.error("Invalid JSON payload", error);
    return new Response("Invalid JSON", { status: 400 });
  }

  if (payload?.event !== "payment.captured") {
    return new Response("Ignored event", { status: 200 });
  }

  const payment = payload?.payload?.payment?.entity;
  if (!payment?.id) {
    return new Response("Missing payment entity", { status: 400 });
  }

  const notes = payment?.notes || {};
  const storeId = notes.store_id || notes.storeId;
  const subscriptionId = notes.subscription_id || notes.subscriptionId;
  const userId = notes.user_id || notes.userId;

  if (!storeId || !subscriptionId || !userId) {
    return new Response("Missing required metadata", { status: 400 });
  }

  const { data: existingPayment, error: existingPaymentError } = await supabase
    .from("payments")
    .select("id")
    .eq("razorpay_payment_id", payment.id)
    .maybeSingle();

  if (existingPaymentError) {
    console.error("Payment lookup failed", existingPaymentError);
    return new Response("Database error", { status: 500 });
  }

  if (existingPayment) {
    return new Response("Already processed", { status: 200 });
  }

  const amountInRupees = typeof payment.amount === "number" ? payment.amount / 100 : null;

  const { error: subscriptionError } = await supabase
    .from("subscriptions")
    .update({
      payment_status: "paid",
      status: "active"
    })
    .eq("id", subscriptionId);

  if (subscriptionError) {
    console.error("Subscription update failed", subscriptionError);
    return new Response("Database error", { status: 500 });
  }

  const { error: storeError } = await supabase
    .from("stores")
    .update({ status: "approved" })
    .eq("id", storeId);

  if (storeError) {
    console.error("Store update failed", storeError);
    return new Response("Database error", { status: 500 });
  }

  const { error: paymentInsertError } = await supabase
    .from("payments")
    .insert({
      user_id: userId,
      store_id: storeId,
      subscription_id: subscriptionId,
      amount: amountInRupees ?? 0,
      currency: payment.currency || "INR",
      status: "paid",
      gateway: "razorpay",
      razorpay_payment_id: payment.id,
      razorpay_order_id: payment.order_id || null,
      razorpay_event_id: payload?.id || null,
      raw_event: payload,
      captured_at: new Date().toISOString()
    });

  if (paymentInsertError) {
    console.error("Payment insert failed", paymentInsertError);
    return new Response("Database error", { status: 500 });
  }

  const subject = "Subscription payment captured and store approved";
  const html = `
    <h2>Subscription approved</h2>
    <p>A payment was captured successfully and the store was approved.</p>
    <ul>
      <li><strong>Store ID:</strong> ${storeId}</li>
      <li><strong>Subscription ID:</strong> ${subscriptionId}</li>
      <li><strong>User ID:</strong> ${userId}</li>
      <li><strong>Payment ID:</strong> ${payment.id}</li>
      <li><strong>Amount:</strong> INR ${amountInRupees ?? "N/A"}</li>
    </ul>
  `;

  await sendAdminEmail({ subject, html });

  return new Response("OK", { status: 200 });
});
