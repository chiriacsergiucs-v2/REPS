// The bundled Watercolor paintings (ADR-062), by the slug of the screen they were drawn for. Metro needs each `require`
// written out.
import type { ImageSourcePropType } from 'react-native';

export const ART = {
  activitate: require('../../tokens/art/activitate.jpg'),
  'alimente-de-la-antrenor': require('../../tokens/art/alimente-de-la-antrenor.jpg'),
  'alimente-proprii': require('../../tokens/art/alimente-proprii.jpg'),
  'analiza-nutrientilor': require('../../tokens/art/analiza-nutrientilor.jpg'),
  'antrenament-in-desfasurare': require('../../tokens/art/antrenament-in-desfasurare.jpg'),
  'antrenament-incheiat': require('../../tokens/art/antrenament-incheiat.jpg'),
  antrenamente: require('../../tokens/art/antrenamente.jpg'),
  'antrenamente-primite': require('../../tokens/art/antrenamente-primite.jpg'),
  'cauta-un-produs': require('../../tokens/art/cauta-un-produs.jpg'),
  'ce-partajezi': require('../../tokens/art/ce-partajezi.jpg'),
  'cod-de-invitatie': require('../../tokens/art/cod-de-invitatie.jpg'),
  conexiuni: require('../../tokens/art/conexiuni.jpg'),
  'detalii-intrare': require('../../tokens/art/detalii-intrare.jpg'),
  'doar-energie': require('../../tokens/art/doar-energie.jpg'),
  'idei-de-mese': require('../../tokens/art/idei-de-mese.jpg'),
  istoric: require('../../tokens/art/istoric.jpg'),
  'locuri-de-antrenament': require('../../tokens/art/locuri-de-antrenament.jpg'),
  'mese-salvate': require('../../tokens/art/mese-salvate.jpg'),
  obiective: require('../../tokens/art/obiective.jpg'),
  'original-b-food': require('../../tokens/art/original-b-food.jpg'),
  'original-b-today': require('../../tokens/art/original-b-today.jpg'),
  'original-b-work': require('../../tokens/art/original-b-work.jpg'),
  'original-f-today': require('../../tokens/art/original-f-today.jpg'),
  'original-f-work': require('../../tokens/art/original-f-work.jpg'),
  'partajare-cu-antrenorul': require('../../tokens/art/partajare-cu-antrenorul.jpg'),
  progres: require('../../tokens/art/progres.jpg'),
  'sabloane-trimise': require('../../tokens/art/sabloane-trimise.jpg'),
  'chestionar-saptamanal': require('../../tokens/art/chestionar-saptamanal.jpg'),
  'export-csv': require('../../tokens/art/export-csv.jpg'),
  'import-csv': require('../../tokens/art/import-csv.jpg'),
  'invita-un-client': require('../../tokens/art/invita-un-client.jpg'),
  'lista-de-azi': require('../../tokens/art/lista-de-azi.jpg'),
  'planuri-de-antrenament': require('../../tokens/art/planuri-de-antrenament.jpg'),
  saptamana: require('../../tokens/art/saptamana.jpg'),
} satisfies Record<string, ImageSourcePropType>;

export type ArtName = keyof typeof ART;
