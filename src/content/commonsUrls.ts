export interface CommonsImageFile {
  /** Path under `upload.wikimedia.org/wikipedia/commons/`: `a/ab/File_name.jpg`. */
  path: string;
  width: number;
  height: number;
}

/** An image ready for `<img>`: URL, responsive candidates and intrinsic size when known. */
export interface ImageSource {
  url: string;
  alt: string;
  srcSet?: string;
  width?: number;
  height?: number;
  /** Served by Wikimedia Commons, so it may fail offline or when the file is gone. */
  external?: boolean;
}

const UPLOAD_BASE = 'https://upload.wikimedia.org/wikipedia/commons/';

/**
 * Thumbnail widths Wikimedia serves without throttling (its standard steps): ~500 px for a
 * content column, ~960 px for dense screens.
 */
export const COMMONS_THUMB_WIDTHS = [500, 960] as const;

/** URL of a Commons file scaled to `width` pixels, or the original when it is not wider. */
export function commonsThumbUrl(file: CommonsImageFile, width: number): string {
  if (width >= file.width) return UPLOAD_BASE + file.path;
  const name = file.path.slice(file.path.lastIndexOf('/') + 1);
  const thumbName = /\.svg$/i.test(name) ? `${name}.png` : name;
  return `${UPLOAD_BASE}thumb/${file.path}/${String(width)}px-${thumbName}`;
}

/** `src` and `srcset` of a Commons file at the standard thumbnail widths. */
export function commonsImageSource(file: CommonsImageFile, alt: string): ImageSource {
  const candidates = [
    ...new Map(
      COMMONS_THUMB_WIDTHS.map((width) => {
        const shown = Math.min(width, file.width);
        return [shown, commonsThumbUrl(file, width)] as const;
      }),
    ),
  ];
  return {
    url: candidates[0]?.[1] ?? UPLOAD_BASE + file.path,
    alt,
    srcSet: candidates.map(([width, url]) => `${url} ${String(width)}w`).join(', '),
    width: file.width,
    height: file.height,
    external: true,
  };
}
