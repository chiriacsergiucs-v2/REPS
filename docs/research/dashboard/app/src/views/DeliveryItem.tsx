import { Crumbs, Empty } from '../components/ui.tsx';
import { useApp, useT } from '../ctx.tsx';

const copy = {
  ro: {
    heading: 'Capturi de ecran',
    synthetic: 'Capturile folosesc date fictive de planificare.',
  },
  en: {
    heading: 'Screenshots',
    synthetic: 'The screenshots use synthetic planning data.',
  },
};

export function DeliveryItem({ id }: { id: string }) {
  const { data, lang } = useApp();
  const t = useT();
  const item = data.plan.deliveryEvidence?.find((record) => record.id === id);
  return (
    <>
      <Crumbs items={[[t('navWorkspace'), '#/workspace'], [id]]} />
      {item ? (
        <>
          <h1>
            <code>{id}</code> {item.title}
          </h1>
          <section aria-labelledby="delivery-screenshots">
            <h2 id="delivery-screenshots">{copy[lang].heading}</h2>
            <p className="muted">
              <time dateTime={item.date}>{item.date}</time> ·{' '}
              <a href={`https://github.com/chiriacsergiucs-v2/RitM/commit/${item.revision}`}>
                <code>{item.revision.slice(0, 7)}</code>
              </a>
            </p>
            <p>{copy[lang].synthetic}</p>
            {item.screens.map(({ id, path, width, height, description }) => {
              const src = `${import.meta.env.BASE_URL}${path}`;
              return (
                <figure key={id} className="delivery-screenshot panel">
                  <a href={src}>
                    <img src={src} width={width} height={height} loading="lazy" alt={description[lang]} />
                  </a>
                  <figcaption>{description[lang]}</figcaption>
                </figure>
              );
            })}
          </section>
        </>
      ) : (
        <Empty>{t('notFound')}</Empty>
      )}
    </>
  );
}
