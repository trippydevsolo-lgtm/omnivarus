-- APPROVED by Trippy 25 Dec 2026 06:55 UTC ("Hide all 11 tonight"): hide the last 3 of 11 Windows 10/11 look-alike download repos found by the /admin/clusters spotter (the other 8 were flagged by the live dossier check 25 Dec 06:37-06:51 UTC).
-- Sticky via the activity-lure id. Guarded on id and full_name, unflagged only. Run after the sort-50 and hide-23 SQL.
with targets(id, full_name, label, detail) as (values
  (1498424169::bigint, 'mergesun2005/arturia-efx-fragments',
   'Hidden: unverified downloads',
   'Manual review 25 Dec 2026: one of a group of look-alike "Name - ... on Windows 10/11" download repos from accounts made 7 to 15 Dec, each with 7 or 8 commits, its own github.io page and about 350 to 400 stars; 56 repos with the same template were already hidden. Real projects of these names live under their own orgs. Same pattern as known malware lures. Not a confirmed malware finding.'),
  (1494549274::bigint, 'andreyavci/checkmk',
   'Hidden: unverified downloads',
   'Manual review 25 Dec 2026: one of a group of look-alike "Name - ... on Windows 10/11" download repos from accounts made 7 to 15 Dec, each with 7 or 8 commits, its own github.io page and about 350 to 400 stars; 56 repos with the same template were already hidden. Real projects of these names live under their own orgs. Same pattern as known malware lures. Not a confirmed malware finding.'),
  (1494526562::bigint, 'Codeappcli50/grafana',
   'Hidden: unverified downloads',
   'Manual review 25 Dec 2026: one of a group of look-alike "Name - ... on Windows 10/11" download repos from accounts made 7 to 15 Dec, each with 7 or 8 commits, its own github.io page and about 350 to 400 stars; 56 repos with the same template were already hidden. Real projects of these names live under their own orgs. Same pattern as known malware lures. Not a confirmed malware finding.')
),
upd as (
  update public.repos r
  set flagged = true, early_score = null,
      flag_reasons = coalesce(r.flag_reasons, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('id','activity-lure','label',t.label,'detail',t.detail))
  from targets t
  where r.id = t.id and r.full_name = t.full_name and coalesce(r.flagged,false) = false
    and not (coalesce(r.flag_reasons,'[]'::jsonb) @> '[{"id":"activity-lure"}]')
  returning r.id, r.full_name
)
insert into public.guard_log (repo_id, full_name, action, reason)
select id, full_name, 'flagged', 'Manual review 25 Dec 2026: 3 Windows 10/11 look-alike repos (hide_11_windows_lures).' from upd;
-- Expect exactly 3 rows flagged and 3 guard_log rows. Stop and report if more.
