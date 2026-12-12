import { describe, expect, it } from 'vitest';
import { en, resolveLocalization } from '../src/localization';

const translations = {
  de: { draw: 'Zeichnen', submitButtonText: 'Senden' },
  'pt-BR': { draw: 'Desenhar' },
};

describe('resolveLocalization', () => {
  it('defaults to English', () => {
    expect(resolveLocalization(undefined)).toEqual(en);
  });

  it('matches the language of a regional tag, with _ or -', () => {
    expect(resolveLocalization('de-AT', translations).draw).toBe('Zeichnen');
    expect(resolveLocalization('de_DE', translations).draw).toBe('Zeichnen');
  });

  it('prefers the full tag over the language', () => {
    expect(resolveLocalization('pt-BR', translations).draw).toBe('Desenhar');
  });

  it('fills missing keys from English', () => {
    expect(resolveLocalization('de', translations).undo).toBe(en.undo);
  });

  it('applies overrides last', () => {
    expect(resolveLocalization('de', translations, { draw: 'Malen' }).draw).toBe('Malen');
  });

  it('falls back to English for unknown locales', () => {
    expect(resolveLocalization('ja', translations)).toEqual(en);
  });
});
