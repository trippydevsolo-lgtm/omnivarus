-- Hide 1276486/ZERO-X-Bypass-Jailbreak (AI jailbreak / EDR-bypass tool), approved by Trippy 23 Dec 2026.
with upd as (
  update public.repos r
  set flagged = true,
      early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'id', 'activity-lure',
        'label', 'Hidden after a manual review',
        'detail', 'Manual review 23 Dec 2026: AI jailbreak and EDR-bypass tool; not listed on Omnivarus.'))
  where r.id = 1462185988 and r.full_name = '1276486/ZERO-X-Bypass-Jailbreak'
    and r.flagged = false
    and not (coalesce(r.flag_reasons, '[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual review, jailbreak/EDR-bypass tool.' from upd;