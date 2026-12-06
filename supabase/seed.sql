insert into public.categories (id, user_id, name, category_kind, icon_key, is_system, sort_order)
values
  ('10000000-0000-4000-8000-000000000001', null, 'Alimentation', 'expense', 'utensils', true, 10),
  ('10000000-0000-4000-8000-000000000002', null, 'Transport', 'expense', 'car', true, 20),
  ('10000000-0000-4000-8000-000000000003', null, 'Logement', 'expense', 'home', true, 30),
  ('10000000-0000-4000-8000-000000000004', null, 'Shopping', 'expense', 'shopping-bag', true, 40),
  ('10000000-0000-4000-8000-000000000005', null, 'Factures', 'expense', 'receipt', true, 50),
  ('10000000-0000-4000-8000-000000000006', null, 'Santé', 'expense', 'heart-pulse', true, 60),
  ('10000000-0000-4000-8000-000000000007', null, 'Éducation', 'expense', 'graduation-cap', true, 70),
  ('10000000-0000-4000-8000-000000000008', null, 'Divertissement', 'expense', 'ticket', true, 80),
  ('10000000-0000-4000-8000-000000000009', null, 'Abonnements', 'expense', 'repeat', true, 90),
  ('10000000-0000-4000-8000-000000000010', null, 'Voyage', 'expense', 'plane', true, 100),
  ('10000000-0000-4000-8000-000000000011', null, 'Autre dépense', 'expense', 'circle-ellipsis', true, 110),
  ('20000000-0000-4000-8000-000000000001', null, 'Salaire', 'income', 'briefcase-business', true, 10),
  ('20000000-0000-4000-8000-000000000002', null, 'Freelance', 'income', 'laptop', true, 20),
  ('20000000-0000-4000-8000-000000000003', null, 'Activité / Business', 'income', 'store', true, 30),
  ('20000000-0000-4000-8000-000000000004', null, 'Remboursement', 'income', 'rotate-ccw', true, 40),
  ('20000000-0000-4000-8000-000000000005', null, 'Cadeau', 'income', 'gift', true, 50),
  ('20000000-0000-4000-8000-000000000006', null, 'Autre revenu', 'income', 'circle-plus', true, 60)
on conflict (id) do nothing;
