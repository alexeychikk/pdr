import { describe, expect, it } from 'vitest';
import { commonsUploadPath } from './commons';

describe('commonsUploadPath', () => {
  it('builds the upload path from the MD5 of the file title with underscores', () => {
    expect(commonsUploadPath('Example.jpg')).toBe('a/a9/Example.jpg');
    expect(commonsUploadPath('Volvo FM tank truck in Kharkiv, Ukraine.jpg')).toBe(
      'b/bd/Volvo_FM_tank_truck_in_Kharkiv,_Ukraine.jpg',
    );
  });
});
