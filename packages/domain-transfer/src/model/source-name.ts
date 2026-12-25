// Brand names of the FIT manufacturer ids (`fit-file-parser` profile) that are stored as an activity's source (F-126).
// Display only: the stored source and source reference keep the id, so duplicate detection and the preference hold.
const BRANDS = new Map<string, string>([
  ['bryton', 'Bryton'],
  ['bryton_sensors', 'Bryton'],
  ['concept2', 'Concept2'],
  ['coros', 'COROS'],
  ['garmin', 'Garmin'],
  ['hammerhead', 'Hammerhead'],
  ['huawei', 'Huawei'],
  ['igpsport', 'iGPSPORT'],
  ['lezyne', 'Lezyne'],
  ['magene', 'Magene'],
  ['magellan', 'Magellan'],
  ['mywhoosh', 'MyWhoosh'],
  ['peloton', 'Peloton'],
  ['polar_electro', 'Polar'],
  ['sigmasport', 'Sigma'],
  ['strava', 'Strava'],
  ['suunto', 'Suunto'],
  ['technogym', 'Technogym'],
  ['timex', 'Timex'],
  ['tomtom', 'TomTom'],
  ['trainer_road', 'TrainerRoad'],
  ['wahoo_fitness', 'Wahoo'],
  ['whoop', 'WHOOP'],
  ['zepp', 'Zepp'],
  ['zwift', 'Zwift'],
]);

export const activitySourceName = (source: string): string | null => BRANDS.get(source) ?? null;
