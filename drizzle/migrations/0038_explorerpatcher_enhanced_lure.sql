-- 0039: manual lure review (23 Dec 2026). Last repo of a 10-repo "-Enhanced" lure network; GitHub removed the other nine.
with upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure',
        'label', 'Hidden after a manual lure review',
        'detail', 'Manual review 23 Dec 2026: part of a same-day "-Enhanced" lure network posing as enhanced builds of desktop apps; offers only executable/archive downloads with no source.'))
  where r.id = 1491977664 and r.full_name = 'Archmorattle/ExplorerPatcher-Enhanced'
    and r.flagged = false
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual lure review, -Enhanced network (migration 0039).' from upd;