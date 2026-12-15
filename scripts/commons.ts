import { createHash } from 'node:crypto';

/** Path of a Commons file under `upload.wikimedia.org/wikipedia/commons/`: `a/ab/File_name.jpg`. */
export function commonsUploadPath(file: string): string {
  const name = file.replaceAll(' ', '_');
  const hash = createHash('md5').update(name).digest('hex');
  return `${hash.slice(0, 1)}/${hash.slice(0, 2)}/${name}`;
}
