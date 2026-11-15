import { deriveShortTitle } from './lab-directory.service';

describe('deriveShortTitle', () => {
  it('drops the "Laboratoire de Recherche en" prefix and the trailing acronym', () => {
    expect(deriveShortTitle("Laboratoire de Recherche en Sciences de l'Ingénieur et Innovation (LaRSII)"))
      .toBe("Sciences de l'Ingénieur et Innovation");
  });

  it('cuts very long names on a word boundary', () => {
    const short = deriveShortTitle('Laboratoire des Systèmes Intelligents, de la Robotique Collaborative et des Énergies Renouvelables');
    expect(short.length).toBeLessThanOrEqual(41);
    expect(short.endsWith('…')).toBe(true);
  });

  it('keeps names that already fit', () => {
    expect(deriveShortTitle('Technologies Avancées')).toBe('Technologies Avancées');
  });
});
