// A Watercolor painting above or beside a screen title (ADR-062). Decorative: it never carries meaning, so `alt=""`. The
// files are bundled from `packages/tokens/art` (CSP `img-src 'self' data:`); none is loaded from another origin.
import type { ReactElement } from 'react';

export type ArtName =
  | 'activitate'
  | 'alimente-de-la-antrenor'
  | 'alimente-proprii'
  | 'analiza-nutrientilor'
  | 'antrenament-in-desfasurare'
  | 'antrenament-incheiat'
  | 'antrenamente'
  | 'calendar'
  | 'antrenamente-primite'
  | 'cauta-un-produs'
  | 'ce-partajezi'
  | 'chestionar-saptamanal'
  | 'cod-de-invitatie'
  | 'conexiuni'
  | 'detalii-intrare'
  | 'doar-energie'
  | 'export-csv'
  | 'idei-de-mese'
  | 'import-csv'
  | 'intra-in-cont'
  | 'invita-un-client'
  | 'istoric'
  | 'link-primit'
  | 'lista-de-azi'
  | 'mancare'
  | 'locuri-de-antrenament'
  | 'mese-salvate'
  | 'obiective'
  | 'original-b-food'
  | 'original-b-today'
  | 'original-b-work'
  | 'original-f-today'
  | 'original-f-work'
  | 'partajare-cu-antrenorul'
  | 'planuri-de-antrenament'
  | 'progres'
  | 'sabloane-trimise'
  | 'saptamana';

const URLS = import.meta.glob<string>('../../../../packages/tokens/art/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export interface HeroImageProps {
  art: ArtName;
  /** `banner` spans the width; `thumb` is the small square beside or above a title. */
  variant: 'banner' | 'thumb';
}

export function HeroImage({ art, variant }: HeroImageProps): ReactElement {
  const src = URLS[`../../../../packages/tokens/art/${art}.jpg`];
  const frame = `hero hero--${variant}`;
  return (
    <span className={frame}>
      <img className="hero__image" src={src} alt="" />
    </span>
  );
}
