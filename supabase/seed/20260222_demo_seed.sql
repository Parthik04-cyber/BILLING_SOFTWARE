-- Demo seed data (uses the first auth user if present).
with seed_user as (
  select id
  from auth.users
  order by created_at
  limit 1
),

pending_store as (
  insert into public.stores (owner_id, name, status)
  select id, 'Demo Pending Store', 'pending'
  from seed_user
  returning id, owner_id
),

approved_store as (
  insert into public.stores (owner_id, name, status)
  select id, 'Demo Approved Store', 'approved'
  from seed_user
  returning id, owner_id
),

approved_subscription as (
  insert into public.subscriptions (
    user_id,
    store_id,
    plan_type,
    billing_cycle,
    status,
    payment_status,
    current_period_start,
    current_period_end
  )
  select
    approved_store.owner_id,
    approved_store.id,
    'pro',
    'monthly',
    'active',
    'paid',
    now(),
    now() + interval '30 days'
  from approved_store
  returning id, user_id, store_id
),

pending_subscription as (
  insert into public.subscriptions (
    user_id,
    store_id,
    plan_type,
    billing_cycle,
    status,
    payment_status,
    current_period_start,
    current_period_end
  )
  select
    pending_store.owner_id,
    pending_store.id,
    'medium',
    'monthly',
    'active',
    'pending',
    now(),
    now() + interval '30 days'
  from pending_store
  returning id, user_id, store_id
)

insert into public.payments (
  user_id,
  store_id,
  subscription_id,
  amount,
  currency,
  status,
  gateway,
  razorpay_payment_id,
  razorpay_order_id,
  razorpay_event_id,
  raw_event,
  captured_at
)
select
  approved_subscription.user_id,
  approved_subscription.store_id,
  approved_subscription.id,
  299.00,
  'INR',
  'paid',
  'razorpay',
  'pay_demo_approved',
  'order_demo_approved',
  'evt_demo_approved',
  jsonb_build_object(
    'event', 'payment.captured',
    'id', 'evt_demo_approved',
    'payload', jsonb_build_object(
      'payment', jsonb_build_object(
        'entity', jsonb_build_object(
          'id', 'pay_demo_approved',
          'order_id', 'order_demo_approved',
          'currency', 'INR',
          'amount', 29900
        )
      )
    )
  ),
  now()
from approved_subscription;
