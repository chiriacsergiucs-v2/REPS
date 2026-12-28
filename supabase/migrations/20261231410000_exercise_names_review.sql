-- Corrections from a second AI review of the Romanian exercise names (Task 934; not a human review). Forward-only
-- (QG-10). Only a row still holding the old name changes; athletes' own exercises keep the name they were saved with.
update public.strength_exercise_catalog c set name = v.new_name
  from (values
    ('behind-the-back-barbell-wrist-curl', 'Flexii de încheietură cu bara la spate',
      'Flexii ale încheieturii cu bara la spate'),
    ('frog-pump', 'Pompa broaștei',
      'Punte fesieră în poziția broaștei'),
    ('half-kneeling-band-lat-pulldown', 'Tracțiuni cu banda din sprijin pe un genunchi',
      'Tracțiuni de sus în jos cu banda din sprijin pe un genunchi'),
    ('kneeling-high-pulley-row', 'Ramat la scripetele de sus din genunchi',
      'Ramat la cablul de sus din genunchi'),
    ('machine-glute-kickback', 'Extensia fesierilor la aparat',
      'Extensia șoldului înapoi la aparat'),
    ('plate-loaded-iso-lateral-decline-chest-press', 'Presă declinată izolaterală la aparat cu discuri',
      'Presă de piept declinată izolaterală la aparat cu discuri'),
    ('plate-loaded-iso-lateral-front-lat-pulldown', 'Tracțiuni în față izolaterale la aparat cu discuri',
      'Tracțiuni în față izolaterale la helcometru cu discuri'),
    ('plate-loaded-iso-lateral-wide-pulldown', 'Tracțiuni largi izolaterale la aparat cu discuri',
      'Tracțiuni izolaterale la helcometru cu priză largă și discuri'),
    ('plate-pinch', 'Ciupirea discurilor',
      'Ținerea discurilor în degete'),
    ('reverse-ez-bar-curl', 'Flexii inverse cu bara EZ',
      'Flexii în pronație cu bara EZ'),
    ('seated-high-back-row', 'Ramat la cablu din șezut cu spătar înalt',
      'Ramat la cablu din șezut pentru partea superioară a spatelui'),
    ('selectorized-dual-axis-lat-pulldown', 'Tracțiuni în două axe la aparat cu plăci',
      'Tracțiuni în două axe la helcometru cu plăci'),
    ('single-leg-leg-extension', 'Extensie pentru cvadricepși pe un picior',
      'Extensii pentru cvadricepși pe un picior'),
    ('single-leg-seated-leg-curl', 'Flexie de picior din șezut pe un picior',
      'Flexii de picioare din șezut pe un picior'),
    ('stair-climber', 'Aparatul de urcat scări',
      'Aparat de urcat scări')
  ) as v(source_code, old_name, new_name)
 where c.source = 'open_exercise_atlas' and c.source_code = v.source_code and c.name = v.old_name;
