// The bundled Watercolor paintings (ADR-062), by the slug of the screen they were drawn for. Metro needs each image
// imported by name.
import type { ImageSourcePropType } from 'react-native';
import activitate from '../../tokens/art/activitate.jpg';
import alimenteDeLaAntrenor from '../../tokens/art/alimente-de-la-antrenor.jpg';
import alimenteProprii from '../../tokens/art/alimente-proprii.jpg';
import analizaNutrientilor from '../../tokens/art/analiza-nutrientilor.jpg';
import antrenamentInDesfasurare from '../../tokens/art/antrenament-in-desfasurare.jpg';
import antrenamentIncheiat from '../../tokens/art/antrenament-incheiat.jpg';
import antrenamente from '../../tokens/art/antrenamente.jpg';
import antrenamentePrimite from '../../tokens/art/antrenamente-primite.jpg';
import calendar from '../../tokens/art/calendar.jpg';
import cautaUnProdus from '../../tokens/art/cauta-un-produs.jpg';
import cePartajezi from '../../tokens/art/ce-partajezi.jpg';
import codDeInvitatie from '../../tokens/art/cod-de-invitatie.jpg';
import conexiuni from '../../tokens/art/conexiuni.jpg';
import detaliiIntrare from '../../tokens/art/detalii-intrare.jpg';
import doarEnergie from '../../tokens/art/doar-energie.jpg';
import ideiDeMese from '../../tokens/art/idei-de-mese.jpg';
import istoric from '../../tokens/art/istoric.jpg';
import locuriDeAntrenament from '../../tokens/art/locuri-de-antrenament.jpg';
import meseSalvate from '../../tokens/art/mese-salvate.jpg';
import obiective from '../../tokens/art/obiective.jpg';
import originalBFood from '../../tokens/art/original-b-food.jpg';
import originalBToday from '../../tokens/art/original-b-today.jpg';
import originalBWork from '../../tokens/art/original-b-work.jpg';
import originalFToday from '../../tokens/art/original-f-today.jpg';
import originalFWork from '../../tokens/art/original-f-work.jpg';
import partajareCuAntrenorul from '../../tokens/art/partajare-cu-antrenorul.jpg';
import progres from '../../tokens/art/progres.jpg';
import sabloaneTrimise from '../../tokens/art/sabloane-trimise.jpg';
import chestionarSaptamanal from '../../tokens/art/chestionar-saptamanal.jpg';
import exportCsv from '../../tokens/art/export-csv.jpg';
import importCsv from '../../tokens/art/import-csv.jpg';
import intraInCont from '../../tokens/art/intra-in-cont.jpg';
import invitaUnClient from '../../tokens/art/invita-un-client.jpg';
import linkPrimit from '../../tokens/art/link-primit.jpg';
import listaDeAzi from '../../tokens/art/lista-de-azi.jpg';
import mancare from '../../tokens/art/mancare.jpg';
import planuriDeAntrenament from '../../tokens/art/planuri-de-antrenament.jpg';
import saptamana from '../../tokens/art/saptamana.jpg';

export const ART = {
  activitate,
  'alimente-de-la-antrenor': alimenteDeLaAntrenor,
  'alimente-proprii': alimenteProprii,
  'analiza-nutrientilor': analizaNutrientilor,
  'antrenament-in-desfasurare': antrenamentInDesfasurare,
  'antrenament-incheiat': antrenamentIncheiat,
  antrenamente,
  'antrenamente-primite': antrenamentePrimite,
  calendar,
  'cauta-un-produs': cautaUnProdus,
  'ce-partajezi': cePartajezi,
  'cod-de-invitatie': codDeInvitatie,
  conexiuni,
  'detalii-intrare': detaliiIntrare,
  'doar-energie': doarEnergie,
  'idei-de-mese': ideiDeMese,
  istoric,
  'link-primit': linkPrimit,
  'locuri-de-antrenament': locuriDeAntrenament,
  'mese-salvate': meseSalvate,
  mancare,
  obiective,
  'original-b-food': originalBFood,
  'original-b-today': originalBToday,
  'original-b-work': originalBWork,
  'original-f-today': originalFToday,
  'original-f-work': originalFWork,
  'partajare-cu-antrenorul': partajareCuAntrenorul,
  progres,
  'sabloane-trimise': sabloaneTrimise,
  'chestionar-saptamanal': chestionarSaptamanal,
  'export-csv': exportCsv,
  'import-csv': importCsv,
  'intra-in-cont': intraInCont,
  'invita-un-client': invitaUnClient,
  'lista-de-azi': listaDeAzi,
  'planuri-de-antrenament': planuriDeAntrenament,
  saptamana,
} satisfies Record<string, ImageSourcePropType>;

export type ArtName = keyof typeof ART;
