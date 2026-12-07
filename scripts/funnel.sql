-- Lovora funnel queries — run against the production database (Neon SQL editor,
-- or `psql $DATABASE_URL`). The events table holds first-party beacons:
--   landing_view, landing_signup_click, signup_started,
--   install_prompt_show, install_click, install_done, client_error
-- Everything after signup is derivable from real rows (people, couples,
-- couple_members, messages, ritual_checks), so no beacon is spent on it.
-- Rows older than 90 days are deleted daily by the purge job.

-- 1. Daily funnel for the last 30 days: views → signup intent → signups.
select
  date_trunc('day', created_at) as day,
  count(*) filter (where name = 'landing_view')      as landing_views,
  count(*) filter (where name = 'landing_signup_click') as signup_clicks,
  count(*) filter (where name = 'signup_started')    as signups
from events
where created_at > now() - interval '30 days'
group by 1
order by 1;

-- 2. Overall conversion rates since the table was created.
select
  count(*) filter (where name = 'landing_view')         as landing_views,
  count(*) filter (where name = 'landing_signup_click') as signup_clicks,
  count(*) filter (where name = 'signup_started')       as signups,
  round(100.0 * count(*) filter (where name = 'landing_signup_click')
        / greatest(count(*) filter (where name = 'landing_view'), 1), 1) as view_to_click_pct,
  round(100.0 * count(*) filter (where name = 'signup_started')
        / greatest(count(*) filter (where name = 'landing_signup_click'), 1), 1) as click_to_signup_pct
from events;

-- 3. Install intent: prompt shown → clicked → installed.
select
  count(*) filter (where name = 'install_prompt_show') as prompts_shown,
  count(*) filter (where name = 'install_click')       as prompts_clicked,
  count(*) filter (where name = 'install_done')        as installed,
  round(100.0 * count(*) filter (where name = 'install_click')
        / greatest(count(*) filter (where name = 'install_prompt_show'), 1), 1) as click_pct,
  round(100.0 * count(*) filter (where name = 'install_done')
        / greatest(count(*) filter (where name = 'install_click'), 1), 1) as done_pct
from events
where created_at > now() - interval '90 days';

-- 4. Activation: of people who signed up in the last 30 days, how many
--    joined a couple, sent a first message, or kept a ritual.
select
  count(*) as signups_30d,
  count(*) filter (where in_couple)           as joined_couple,
  count(*) filter (where sent_message)        as sent_first_message,
  count(*) filter (where kept_ritual)         as kept_first_ritual
from (
  select p.id,
    exists (select 1 from couple_members cm where cm.person_id = p.id and cm.status = 'active') as in_couple,
    exists (select 1 from messages m where m.sender_id = p.id)                                  as sent_message,
    exists (select 1 from ritual_checks rc where rc.person_id = p.id)                           as kept_ritual
  from people p
  where p.created_at > now() - interval '30 days' and p.deletion_requested_at is null
) t;

-- 5. Client errors by message — the top stability signal from /api/log-error.
select
  meta->>'message' as message,
  count(*)         as hits,
  max(created_at)  as last_seen
from events
where name = 'client_error' and created_at > now() - interval '14 days'
group by 1
order by hits desc
limit 20;

-- 6. Weekly active couples (either member did anything in the week):
--    proxies "couples consistently using it" without extra beacons.
select date_trunc('week', week) as week_start, active_couples from (
  select gs::date as week,
    (select count(distinct m.couple_id) from couple_members m
     join messages msg on msg.sender_id = m.person_id
     where m.status = 'active' and msg.created_at > gs - interval '7 days'
       and msg.created_at <= gs) as active_couples
  from generate_series(date_trunc('week', now() - interval '5 weeks'), date_trunc('week', now()), interval '1 week') as gs
) t order by week_start;

-- 7. Invite outcomes for the last 30 days: the product's core loop, since a
--    world holds exactly two people. Sent → accepted within 72 hours,
--    revoked, or left to expire.
select
  count(*)                                                        as invites_created,
  count(*) filter (where accepted_at is not null)                  as accepted,
  count(*) filter (where accepted_at is not null
                     and accepted_at - created_at <= interval '72 hours') as accepted_within_72h,
  count(*) filter (where revoked_at is not null)                   as revoked,
  count(*) filter (where accepted_at is null and revoked_at is null
                     and expires_at < now())                       as expired_pending,
  round(100.0 * count(*) filter (where accepted_at is not null)
        / greatest(count(*), 1), 1)                                as accept_pct
from invitations
where created_at > now() - interval '30 days';

-- 8. Pair activation for couples formed in the last 30 days: both slots
--    active, both members having sent a message, and shared media or a kept
--    ritual — the "both people actually showed up" bar.
select
  count(*)                              as couples_30d,
  count(*) filter (where both_members)  as both_members_active,
  count(*) filter (where both_messaged) as both_messaged,
  count(*) filter (where shared_media)  as shared_media,
  count(*) filter (where kept_ritual)   as kept_ritual
from (
  select c.id,
    (select count(*) from couple_members cm
      where cm.couple_id = c.id and cm.status = 'active') = 2 as both_members,
    (select count(distinct m.sender_id) from messages m
      where m.couple_id = c.id
        and m.sender_id in (select cm.person_id from couple_members cm
                            where cm.couple_id = c.id and cm.status = 'active')
        and m.deleted_at is null) = 2 as both_messaged,
    exists (select 1 from media me where me.couple_id = c.id)
      or exists (select 1 from photos ph where ph.couple_id = c.id) as shared_media,
    exists (select 1 from ritual_checks rc where rc.couple_id = c.id) as kept_ritual
  from couples c
  where c.created_at > now() - interval '30 days'
) t;

-- 9. Pair-retention cohorts: couples formed per week (last 60 days) and, of
--    those, the share whose pair was active (either member sent a message)
--    within 7 days of forming and again on days 8–14.
select
  date_trunc('week', c.created_at)  as formed_week,
  count(*)                           as couples_formed,
  count(*) filter (where d7.active)  as active_within_7d,
  count(*) filter (where d14.active) as active_days_8_14
from couples c
left join lateral (
  select exists (select 1 from messages m
    where m.couple_id = c.id and m.created_at >= c.created_at
      and m.created_at < c.created_at + interval '7 days') as active
) d7 on true
left join lateral (
  select exists (select 1 from messages m
    where m.couple_id = c.id and m.created_at >= c.created_at + interval '7 days'
      and m.created_at < c.created_at + interval '14 days') as active
) d14 on true
where c.created_at > now() - interval '60 days'
group by 1
order by 1;
