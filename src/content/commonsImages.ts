import images from 'virtual:pdr-commons-images';
import { commonsImageSource, type ImageSource } from './commonsUrls';

export type { CommonsImageFile, ImageSource } from './commonsUrls';

/** Image source of a Commons file listed in `attributions.json`; undefined for an unknown file. */
export function commonsImage(title: string, alt: string): ImageSource | undefined {
  const file = images[title];
  return file && commonsImageSource(file, alt);
}
