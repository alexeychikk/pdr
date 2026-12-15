import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { ExternalLink } from '../../components/ContentLink/ContentLink';
import { attributions, mediaUrl, signs } from '../../content/load';
import { commonsFileUrl } from '../../content/schema';
import styles from './sources.module.css';

const RULES_SOURCE_URL = 'https://pdr.infotech.gov.ua/theory/rules/1';
const COMMONS_SIGNS_URL = 'https://commons.wikimedia.org/wiki/Category:SVG_road_signs_in_Ukraine';
const TEAM_DRAWN_SIGNS = ['5.66', '7.30'];

function LicenseLink({ id }: { id: string }) {
  const license = attributions.licenses.find((entry) => entry.id === id);
  if (!license) return <>{id}</>;
  return <ExternalLink href={license.url}>{license.name}</ExternalLink>;
}

function signName(code: string): string | undefined {
  return signs.signs.find((sign) => sign.id === code)?.name;
}

export function SourcesPage() {
  return (
    <section className={styles.page}>
      <h1>Джерела та ліцензії</h1>

      <section aria-labelledby="sources-texts">
        <h2 id="sources-texts" className={styles.heading}>
          Тексти
        </h2>
        <p>
          Текст Правил дорожнього руху, описи знаків, розмітки та сигналів — офіційний текст ПДР
          України (постанова Кабінету Міністрів України № 1306 від 10.10.2001 зі змінами) з сайту{' '}
          <ExternalLink href={RULES_SOURCE_URL}>pdr.infotech.gov.ua</ExternalLink>. Офіційні
          документи не є об’єктами авторського права. Уроки, пояснення й питання написано для цього
          застосунку.
        </p>
      </section>

      <section aria-labelledby="sources-images">
        <h2 id="sources-images" className={styles.heading}>
          Зображення
        </h2>
        <p>
          Зображення дорожніх знаків узято з Wikimedia Commons (
          <ExternalLink href={COMMONS_SIGNS_URL}>SVG road signs in Ukraine</ExternalLink>) і є
          суспільним надбанням, крім файлів, перелічених нижче.
        </p>
        <p>
          Знаки{' '}
          {TEAM_DRAWN_SIGNS.map((code, i) => (
            <span key={code}>
              {i > 0 && ' і '}
              <Link to={paths.sign(code)}>{code}</Link>
            </span>
          ))}
          , дорожню розмітку, сигнали світлофора й жести регулювальника намальовано командою
          застосунку; їх поширено на умовах <LicenseLink id="cc0-1-0" />.
        </p>
      </section>

      <section aria-labelledby="sources-attribution">
        <h2 id="sources-attribution" className={styles.heading}>
          Файли з атрибуцією
        </h2>
        <p>
          Ці зображення знаків не є суспільним надбанням. Файли оптимізовано без зміни зображення;
          файли під CC BY-SA 4.0 поширюються на тих самих умовах.
        </p>
        <div
          className={styles.tableScroll}
          role="region"
          aria-label="Таблиця файлів з атрибуцією"
          tabIndex={0}
        >
          <table className={styles.table} aria-labelledby="sources-attribution">
            <thead>
              <tr>
                <th scope="col">Знак</th>
                <th scope="col">Файл на Wikimedia Commons</th>
                <th scope="col">Автор</th>
                <th scope="col">Ліцензія</th>
              </tr>
            </thead>
            <tbody>
              {attributions.signs.map((entry) => {
                const name = signName(entry.sign);
                const image = signs.signs.find((sign) => sign.id === entry.sign)?.image;
                const imageUrl = image === undefined ? undefined : mediaUrl(image);
                return (
                  <tr key={entry.sign}>
                    <th scope="row">
                      <Link to={paths.sign(entry.sign)} className={styles.sign}>
                        {imageUrl && (
                          <img src={imageUrl} alt="" className={styles.thumb} loading="lazy" />
                        )}
                        <span>
                          {entry.sign}
                          {name && <span className={styles.signName}> «{name}»</span>}
                        </span>
                      </Link>
                    </th>
                    <td>
                      <ExternalLink href={commonsFileUrl(entry.commonsFile)}>
                        {entry.commonsFile}
                      </ExternalLink>
                    </td>
                    <td>{entry.author}</td>
                    <td>
                      <LicenseLink id={entry.license} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {attributions.images.length > 0 && (
        <section aria-labelledby="sources-illustrations">
          <h2 id="sources-illustrations" className={styles.heading}>
            Ілюстрації з Wikimedia Commons
          </h2>
          <p>
            Фото й схеми до термінів і уроків показано за посиланням з Wikimedia Commons без змін, з
            вільними ліцензіями; файли під CC BY-SA поширюються на тих самих умовах.
          </p>
          <div
            className={styles.tableScroll}
            role="region"
            aria-label="Таблиця ілюстрацій з Wikimedia Commons"
            tabIndex={0}
          >
            <table className={styles.table} aria-labelledby="sources-illustrations">
              <thead>
                <tr>
                  <th scope="col">Файл на Wikimedia Commons</th>
                  <th scope="col">Автор</th>
                  <th scope="col">Ліцензія</th>
                </tr>
              </thead>
              <tbody>
                {attributions.images.map((image) => (
                  <tr key={image.file}>
                    <th scope="row">
                      <ExternalLink href={commonsFileUrl(image.file)}>{image.file}</ExternalLink>
                    </th>
                    <td>{image.author}</td>
                    <td>
                      <LicenseLink id={image.license} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
}

export { SourcesPage as Component };
