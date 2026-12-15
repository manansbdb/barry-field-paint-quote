import { describe, expect, it } from 'vitest';
import { readIrishPlate } from './plate';

describe('Irish plates', () => {
  it('formats current and older Cork plates', () => {
    expect(readIrishPlate('231c12345')).toMatchObject({ recognized: true, formatted: '231-C-12345' });
    expect(readIrishPlate('191-C-4821')).toMatchObject({ recognized: true, formatted: '191-C-4821' });
    expect(readIrishPlate('07 D 1234')).toMatchObject({ recognized: true, formatted: '07-D-1234' });
    expect(readIrishPlate('12-ce-99')).toMatchObject({ recognized: true, formatted: '12-CE-99' });
  });

  it('keeps free text when the plate is not a standard Irish mark', () => {
    const read = readIrishPlate('my old van');
    expect(read.recognized).toBe(false);
    expect(read.formatted).toBeNull();
    expect(read.display).toBe('my old van');
  });
});
