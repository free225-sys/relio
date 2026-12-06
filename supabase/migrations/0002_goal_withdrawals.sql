-- RELIO 0002 — retraits sur un objectif d'épargne (lot 4).
-- Décision du 2026-12-06 : un versement est un simple suivi (sans mouvement de compte).
-- Un retrait est un mouvement de signe négatif ; un montant nul reste interdit.

alter table public.goal_contributions
  drop constraint if exists goal_contributions_amount_minor_check;

alter table public.goal_contributions
  add constraint goal_contributions_amount_nonzero_ck check (amount_minor <> 0);

-- Un retrait ne peut pas être lié à un transfert (le lien est réservé aux versements).
alter table public.goal_contributions
  add constraint goal_contributions_withdrawal_unlinked_ck
  check (amount_minor > 0 or linked_transaction_id is null);
