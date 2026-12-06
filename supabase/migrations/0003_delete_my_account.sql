-- RELIO 0003 — suppression du compte depuis l'appli (lot 5).
-- Google Play et l'App Store exigent qu'une appli qui crée des comptes permette de les supprimer.
-- La fonction supprime l'utilisateur appelant ; toutes ses données suivent (on delete cascade).

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'RELIO account deletion requires a signed-in user';
  end if;

  -- Les budgets et récurrents référencent des catégories : on retire d'abord les lignes
  -- dépendantes, puis l'utilisateur (le reste part en cascade).
  delete from public.goal_contributions where user_id = v_user;
  delete from public.savings_goals where user_id = v_user;
  delete from public.recurring_templates where user_id = v_user;
  delete from public.budgets where user_id = v_user;
  delete from public.transactions where user_id = v_user;
  delete from public.accounts where user_id = v_user;
  delete from public.categories where user_id = v_user;
  delete from auth.users where id = v_user;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
