import { describe, expect, it } from 'vitest';
import { categoryRows, pickerShown } from './categories';

describe('the category picker', () => {
  it('is skipped while womenswear is the only door', () => {
    const rows = categoryRows({ menswear: false });
    expect(rows.map((r) => r.name)).toEqual(['Womenswear']);
    expect(pickerShown(rows)).toBe(false);
  });

  it('shows once the menswear form opens on this device, marked In testing', () => {
    const rows = categoryRows({ menswear: true });
    expect(rows.map((r) => [r.name, r.tag])).toEqual([['Womenswear', undefined], ['Menswear', 'In testing']]);
    expect(pickerShown(rows)).toBe(true);
  });

  it('never shows anyone but Cat a door that leads nowhere', () => {
    expect(categoryRows({ menswear: true, lingerie: true }).some((r) => !r.form)).toBe(false);
  });

  it('shows Cat everything, with kids marked not built and held back ones, home among them, marked hidden', () => {
    const rows = categoryRows({ menswear: false, owner: true, lingerie: true });
    expect(rows.map((r) => [r.name, r.tag ?? ''])).toEqual([['Womenswear', ''], ['Menswear', 'Hidden'], ['Kids', 'Not built yet'], ['Home', 'Hidden']]);
    expect(rows[0].also).toBe('Also swim and lingerie');
    expect(rows.filter((r) => !r.form).map((r) => r.id)).toEqual(['kids', 'home']);
    expect(pickerShown(rows, true)).toBe(true);
  });
});
