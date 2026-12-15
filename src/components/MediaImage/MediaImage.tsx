import { useState, type CSSProperties } from 'react';
import type { ImageSource } from '../../content/commonsImages';
import { Icon } from '../Icon/Icon';
import styles from './MediaImage.module.css';

/** Content column width the responsive candidates are chosen for. */
const DEFAULT_SIZES = '(min-width: 768px) 40rem, 100vw';

function ratioStyle({ width, height }: ImageSource): CSSProperties | undefined {
  return width && height
    ? ({ '--media-ratio': `${String(width)} / ${String(height)}` } as CSSProperties)
    : undefined;
}

/**
 * Content image (local or from Wikimedia Commons). Reserves its aspect ratio before it loads and,
 * when it cannot load (offline, removed file), shows a placeholder with the alt text instead of a
 * broken image.
 */
export function MediaImage({
  image,
  className,
  sizes = DEFAULT_SIZES,
}: {
  image: ImageSource;
  className?: string;
  sizes?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const classes = [styles.image, className].filter(Boolean).join(' ');
  if (failedUrl === image.url) {
    return (
      <span
        role="img"
        aria-label={image.alt}
        className={`${classes} ${styles.fallback}`}
        style={ratioStyle(image)}
        data-testid="media-fallback"
      >
        <Icon name="image" size={32} />
        <span aria-hidden="true" className={styles.fallbackText}>
          {image.alt}
        </span>
        <span aria-hidden="true" className={styles.fallbackNote}>
          Зображення недоступне
        </span>
      </span>
    );
  }
  return (
    <img
      src={image.url}
      alt={image.alt}
      className={classes}
      style={ratioStyle(image)}
      {...(image.srcSet ? { srcSet: image.srcSet, sizes } : {})}
      {...(image.width && image.height ? { width: image.width, height: image.height } : {})}
      {...(image.external ? { crossOrigin: 'anonymous', referrerPolicy: 'no-referrer' } : {})}
      loading="lazy"
      decoding="async"
      onError={() => {
        setFailedUrl(image.url);
      }}
    />
  );
}
