-- Starter meal plans for the setup wizard (goal setup-wizard-2027-01-01, task W3): one row per goal (lose, maintain,
-- gain) and meal count (3, 4, 5) in food_plan_templates. Forward-only and additive (QG-10).
--
-- Each plan is one original day repeated on the 7 weekdays. The portions are a drafting choice, sized to about 1600,
-- 2100 and 2600 kcal a day; they are not reviewed by a dietitian (docs/flow-02/wizard-starter-content.md section 4).
--
-- Nutrient values per 100 g (energy kcal, protein, fat, carbohydrate) come from USDA FoodData Central, SR Legacy,
-- public domain (CC0 1.0): https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip,
-- files food_nutrient.csv, nutrient ids 1008, 1003, 1004, 1005; downloaded 2027-01-01. FDC ids:
--   173904  Fulgi de ovăz, uscați
--   170886  Iaurt simplu, parțial degresat
--   173944  Banană
--   170187  Nuci
--   171477  Piept de pui la cuptor
--   169757  Orez alb fiert, fără sare
--   170457  Roșii crude
--   171413  Ulei de măsline
--   171956  Cod la cuptor
--   170440  Cartofi fierți, fără sare
--   169967  Broccoli fiert, fără sare
--   171688  Măr cu coajă
--   172182  Brânză de vaci 2% grăsime
--   172688  Pâine integrală de grâu
--   173424  Ou fiert tare

with f(k, food) as (values
  ('oats', '{"name": "Fulgi de ovăz, uscați", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "379", "proteinPerBasis": "13.15", "fatPerBasis": "6.52", "carbohydratePerBasis": "67.7"}'::jsonb),
  ('yogurt', '{"name": "Iaurt simplu, parțial degresat", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "63", "proteinPerBasis": "5.25", "fatPerBasis": "1.55", "carbohydratePerBasis": "7.04"}'::jsonb),
  ('banana', '{"name": "Banană", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "89", "proteinPerBasis": "1.09", "fatPerBasis": "0.33", "carbohydratePerBasis": "22.84"}'::jsonb),
  ('walnuts', '{"name": "Nuci", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "654", "proteinPerBasis": "15.23", "fatPerBasis": "65.21", "carbohydratePerBasis": "13.71"}'::jsonb),
  ('chicken', '{"name": "Piept de pui la cuptor", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "165", "proteinPerBasis": "31.02", "fatPerBasis": "3.57", "carbohydratePerBasis": "0"}'::jsonb),
  ('rice', '{"name": "Orez alb fiert, fără sare", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "130", "proteinPerBasis": "2.69", "fatPerBasis": "0.28", "carbohydratePerBasis": "28.17"}'::jsonb),
  ('tomato', '{"name": "Roșii crude", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "18", "proteinPerBasis": "0.88", "fatPerBasis": "0.2", "carbohydratePerBasis": "3.89"}'::jsonb),
  ('oil', '{"name": "Ulei de măsline", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "884", "proteinPerBasis": "0", "fatPerBasis": "100", "carbohydratePerBasis": "0"}'::jsonb),
  ('cod', '{"name": "Cod la cuptor", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "105", "proteinPerBasis": "22.83", "fatPerBasis": "0.86", "carbohydratePerBasis": "0"}'::jsonb),
  ('potato', '{"name": "Cartofi fierți, fără sare", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "86", "proteinPerBasis": "1.71", "fatPerBasis": "0.1", "carbohydratePerBasis": "20.01"}'::jsonb),
  ('broccoli', '{"name": "Broccoli fiert, fără sare", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "35", "proteinPerBasis": "2.38", "fatPerBasis": "0.41", "carbohydratePerBasis": "7.18"}'::jsonb),
  ('apple', '{"name": "Măr cu coajă", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "52", "proteinPerBasis": "0.26", "fatPerBasis": "0.17", "carbohydratePerBasis": "13.81"}'::jsonb),
  ('cottage', '{"name": "Brânză de vaci 2% grăsime", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "81", "proteinPerBasis": "10.45", "fatPerBasis": "2.27", "carbohydratePerBasis": "4.76"}'::jsonb),
  ('bread', '{"name": "Pâine integrală de grâu", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "252", "proteinPerBasis": "12.45", "fatPerBasis": "3.5", "carbohydratePerBasis": "42.71"}'::jsonb),
  ('egg', '{"name": "Ou fiert tare", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "155", "proteinPerBasis": "12.58", "fatPerBasis": "10.61", "carbohydratePerBasis": "1.12"}'::jsonb)
), l(goal, meals, meal, pos, k, portion) as (values
  ('lose',3,1,1,'oats','55'), ('lose',3,1,2,'yogurt','170'), ('lose',3,1,3,'banana','95'), ('lose',3,1,4,'walnuts','11'),
  ('lose',3,2,5,'chicken','150'), ('lose',3,2,6,'rice','205'), ('lose',3,2,7,'oil','11'), ('lose',3,2,8,'tomato','150'),
  ('lose',3,3,9,'cod','140'), ('lose',3,3,10,'potato','200'), ('lose',3,3,11,'oil','12'), ('lose',3,3,12,'broccoli','150'),
  ('lose',4,1,1,'oats','45'), ('lose',4,1,2,'yogurt','140'), ('lose',4,1,3,'banana','80'), ('lose',4,1,4,'walnuts','9'),
  ('lose',4,2,5,'chicken','130'), ('lose',4,2,6,'rice','180'), ('lose',4,2,7,'oil','10'), ('lose',4,2,8,'tomato','150'),
  ('lose',4,3,9,'cottage','135'), ('lose',4,3,10,'bread','50'), ('lose',4,4,11,'cod','115'), ('lose',4,4,12,'potato','160'),
  ('lose',4,4,13,'oil','10'), ('lose',4,4,14,'broccoli','150'), ('lose',5,1,1,'oats','55'), ('lose',5,1,2,'yogurt','170'),
  ('lose',5,1,3,'banana','95'), ('lose',5,2,4,'apple','140'), ('lose',5,2,5,'walnuts','13'), ('lose',5,3,6,'chicken','110'),
  ('lose',5,3,7,'rice','155'), ('lose',5,3,8,'oil','8'), ('lose',5,3,9,'tomato','150'), ('lose',5,4,10,'cottage','90'),
  ('lose',5,4,11,'bread','35'), ('lose',5,5,12,'egg','110'), ('lose',5,5,13,'potato','200'), ('lose',5,5,14,'broccoli','150'),
  ('maintain',3,1,1,'oats','75'), ('maintain',3,1,2,'yogurt','220'), ('maintain',3,1,3,'banana','125'), ('maintain',3,1,4,'walnuts','14'),
  ('maintain',3,2,5,'chicken','195'), ('maintain',3,2,6,'rice','275'), ('maintain',3,2,7,'oil','15'), ('maintain',3,2,8,'tomato','150'),
  ('maintain',3,3,9,'cod','190'), ('maintain',3,3,10,'potato','270'), ('maintain',3,3,11,'oil','16'), ('maintain',3,3,12,'broccoli','150'),
  ('maintain',4,1,1,'oats','60'), ('maintain',4,1,2,'yogurt','185'), ('maintain',4,1,3,'banana','105'), ('maintain',4,1,4,'walnuts','12'),
  ('maintain',4,2,5,'chicken','170'), ('maintain',4,2,6,'rice','240'), ('maintain',4,2,7,'oil','13'), ('maintain',4,2,8,'tomato','150'),
  ('maintain',4,3,9,'cottage','175'), ('maintain',4,3,10,'bread','70'), ('maintain',4,4,11,'cod','160'), ('maintain',4,4,12,'potato','220'),
  ('maintain',4,4,13,'oil','13'), ('maintain',4,4,14,'broccoli','150'), ('maintain',5,1,1,'oats','70'), ('maintain',5,1,2,'yogurt','225'),
  ('maintain',5,1,3,'banana','125'), ('maintain',5,2,4,'apple','180'), ('maintain',5,2,5,'walnuts','18'), ('maintain',5,3,6,'chicken','145'),
  ('maintain',5,3,7,'rice','205'), ('maintain',5,3,8,'oil','11'), ('maintain',5,3,9,'tomato','150'), ('maintain',5,4,10,'cottage','115'),
  ('maintain',5,4,11,'bread','45'), ('maintain',5,5,12,'egg','150'), ('maintain',5,5,13,'potato','275'), ('maintain',5,5,14,'broccoli','150'),
  ('gain',3,1,1,'oats','95'), ('gain',3,1,2,'yogurt','270'), ('gain',3,1,3,'banana','160'), ('gain',3,1,4,'walnuts','18'),
  ('gain',3,2,5,'chicken','245'), ('gain',3,2,6,'rice','345'), ('gain',3,2,7,'oil','18'), ('gain',3,2,8,'tomato','150'),
  ('gain',3,3,9,'cod','240'), ('gain',3,3,10,'potato','340'), ('gain',3,3,11,'oil','21'), ('gain',3,3,12,'broccoli','150'),
  ('gain',4,1,1,'oats','75'), ('gain',4,1,2,'yogurt','225'), ('gain',4,1,3,'banana','130'), ('gain',4,1,4,'walnuts','15'),
  ('gain',4,2,5,'chicken','215'), ('gain',4,2,6,'rice','300'), ('gain',4,2,7,'oil','16'), ('gain',4,2,8,'tomato','150'),
  ('gain',4,3,9,'cottage','215'), ('gain',4,3,10,'bread','85'), ('gain',4,4,11,'cod','200'), ('gain',4,4,12,'potato','280'),
  ('gain',4,4,13,'oil','17'), ('gain',4,4,14,'broccoli','150'), ('gain',5,1,1,'oats','90'), ('gain',5,1,2,'yogurt','280'),
  ('gain',5,1,3,'banana','155'), ('gain',5,2,4,'apple','225'), ('gain',5,2,5,'walnuts','22'), ('gain',5,3,6,'chicken','185'),
  ('gain',5,3,7,'rice','255'), ('gain',5,3,8,'oil','14'), ('gain',5,3,9,'tomato','150'), ('gain',5,4,10,'cottage','145'),
  ('gain',5,4,11,'bread','55'), ('gain',5,5,12,'egg','195'), ('gain',5,5,13,'potato','345'), ('gain',5,5,14,'broccoli','150')
)
insert into public.food_plan_templates (name, goal, body)
select 'Plan pentru ' || case l.goal when 'lose' then 'slăbire' when 'maintain' then 'menținere' else 'creștere' end
    || ', ' || l.meals || ' mese pe zi', l.goal,
  jsonb_build_object('items', jsonb_agg(
    jsonb_build_object('weekday', d.weekday, 'meal', l.meal, 'portion', l.portion, 'food', f.food)
    order by d.weekday, l.pos))
from l join f using (k) cross join generate_series(1, 7) d(weekday)
group by l.goal, l.meals
order by l.goal, l.meals;
