-- LedgerIQ Phase 03: Default System Expense Categories
-- Idempotent seed of the 15 system-defined categories (read-only for users).

INSERT INTO public.categories (user_id, name, description, icon, color, is_default)
VALUES
  (NULL, 'Food & Dining', 'Restaurants, cafes, client meals, and snacks', 'utensils', '#059669', true),
  (NULL, 'Travel', 'Flights, trains, buses, and intercity travel', 'plane', '#0284C7', true),
  (NULL, 'Accommodation', 'Hotels, lodging, and business stays', 'bed', '#7C3AED', true),
  (NULL, 'Transportation', 'Cabs, rideshare, metro, parking, and tolls', 'car', '#0D9488', true),
  (NULL, 'Office Supplies', 'Stationery, printing, and workspace essentials', 'paperclip', '#475569', true),
  (NULL, 'Shopping', 'Retail purchases and general merchandise', 'shopping-bag', '#DB2777', true),
  (NULL, 'Groceries', 'Supermarket and pantry purchases', 'shopping-cart', '#16A34A', true),
  (NULL, 'Healthcare', 'Pharmacy, medical consultations, and wellness', 'heart-pulse', '#DC2626', true),
  (NULL, 'Utilities', 'Electricity, internet, phone, and water bills', 'zap', '#D97706', true),
  (NULL, 'Software & Subscriptions', 'SaaS tools, cloud hosting, and licenses', 'laptop', '#2563EB', true),
  (NULL, 'Entertainment', 'Events, media, and team outings', 'ticket', '#9333EA', true),
  (NULL, 'Fuel', 'Petrol, diesel, and EV charging', 'fuel', '#EA580C', true),
  (NULL, 'Education', 'Books, courses, workshops, and conferences', 'graduation-cap', '#0891B2', true),
  (NULL, 'Business Expenses', 'Professional services, legal, and client costs', 'briefcase', '#064E3B', true),
  (NULL, 'Uncategorized', 'Pending manual or AI category assignment', 'circle-help', '#64748B', true)
ON CONFLICT DO NOTHING;
