import { describe, expect, it } from 'vitest';
import { parseDimensions } from './parseDimensions';

describe('parseDimensions', () => {
  it('lee las piezas bien formadas', () => {
    const raw = JSON.stringify([{ id: 1, description: 'Ventana', dimensions: '100x100', quantity: 2 }]);

    expect(parseDimensions(raw)).toEqual([{ description: 'Ventana', dimensions: '100x100', quantity: 2 }]);
  });

  it.each([null, '', 'texto libre', '{"a":1}', '12'])('devuelve una lista vacía para %j', (raw) => {
    expect(parseDimensions(raw)).toEqual([]);
  });

  it('descarta elementos y valores que romperían la pantalla', () => {
    const raw = '[null, 3, [], {"description":{},"dimensions":["x"],"quantity":"7"}]';

    expect(parseDimensions(raw)).toEqual([{ description: undefined, dimensions: undefined, quantity: undefined }]);
  });
});
