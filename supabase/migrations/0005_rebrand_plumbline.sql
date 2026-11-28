-- ════════════════════════════════════════════════════════════════════
-- Plumbline rebrand
--
-- • Agreement ids PACT-#### → AGR-#### (new ids continue the sequence).
-- • Foreign keys to agreements cascade on id updates from now on.
-- • Brand text stored in seeded rows ("PACT …") becomes "Plumbline …".
-- Run after 0004. Safe to run on databases with or without demo data.
-- ════════════════════════════════════════════════════════════════════

-- Let child rows follow an agreement id change
alter table public.agreement_criteria
  drop constraint agreement_criteria_agreement_id_fkey,
  add constraint agreement_criteria_agreement_id_fkey
    foreign key (agreement_id) references public.agreements (id) on delete cascade on update cascade;

alter table public.disputes
  drop constraint disputes_agreement_id_fkey,
  add constraint disputes_agreement_id_fkey
    foreign key (agreement_id) references public.agreements (id) on delete cascade on update cascade;

-- Rename existing ids
update public.agreements
   set id = 'AGR-' || substring(id from 6)
 where id like 'PACT-%';

alter table public.agreements
  alter column id set default ('AGR-' || nextval('public.agreement_number_seq'));

-- Plain-text references (no foreign key) in the activity feed
update public.activity_events
   set agreement_id = 'AGR-' || substring(agreement_id from 6)
 where agreement_id like 'PACT-%';

-- Ids and brand text embedded in stored documents
update public.disputes
   set verdict     = replace(replace(verdict::text, 'PACT-', 'AGR-'), 'PACT Arbiter', 'Plumbline Arbiter')::jsonb
 where verdict::text like '%PACT%';

update public.disputes
   set arbitration = replace(arbitration::text, 'PACT-', 'AGR-')::jsonb
 where arbitration::text like '%PACT-%';

update public.evidence
   set source            = replace(replace(source, 'PACT-', 'AGR-'), 'PACT ', 'Plumbline '),
       inspected_by      = replace(inspected_by, 'PACT ', 'Plumbline '),
       inspection_result = replace(inspection_result, 'PACT ', 'Plumbline ')
 where source like '%PACT%' or inspected_by like '%PACT%' or inspection_result like '%PACT%';

update public.activity_events
   set title = replace(title, 'PACT', 'Plumbline')
 where title like '%PACT%';
