-- 0060: each repo's signal label as a stored column, so the Screener can filter by it
-- (?label=breakout, climbing, steady or cooling) and the home radar tiles can link there.
-- Display only: the expression mirrors classifySignal in src/lib/signals.ts and signal_counts(),
-- reads only the repo's own columns, and changes no score, label rule, threshold or Call.
alter table public.repos
  add column if not exists signal_label text
  generated always as (
    case
      when v24h_measured and v24h < 0 then 'cooling'
      when (3 * case when v1h_measured then v1h else 0 end
            + 1.5 * case when v24h_measured then v24h else 0 end
            + 0.5 * case when v7d_measured then v7d else 0 end) >= 25 then 'breakout'
      when momentum >= 5 then 'climbing'
      else 'steady'
    end
  ) stored;

create index if not exists repos_signal_label_idx on public.repos (signal_label, momentum desc);
