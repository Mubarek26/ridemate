import { ETHIOPIA_POPULAR_PLACES, PlaceCandidate, rankAndDedupePlaces } from './places.util';

describe('smart location search & ranking', () => {
  it('matches partial prefixes like "Add", "Bole", and "Mek"', () => {
    const addResults = rankAndDedupePlaces('Add', ETHIOPIA_POPULAR_PLACES);
    expect(addResults.length).toBeGreaterThan(0);
    expect(addResults[0].name).toBe('Addis Ababa');

    const boleResults = rankAndDedupePlaces('Bole', ETHIOPIA_POPULAR_PLACES);
    expect(boleResults.length).toBeGreaterThanOrEqual(3);
    expect(
      boleResults.every(
        (r) => r.label.toLowerCase().includes('bole') || r.subtitle.toLowerCase().includes('bole'),
      ),
    ).toBe(true);

    const mekResults = rankAndDedupePlaces('Mek', ETHIOPIA_POPULAR_PLACES);
    expect(mekResults.length).toBeGreaterThan(0);
    expect(mekResults[0].name).toBe('Mekelle');
  });

  it('supports multi-word partial matching and minor spelling mistakes', () => {
    const multiWord = rankAndDedupePlaces('meskel sq', ETHIOPIA_POPULAR_PLACES);
    expect(multiWord[0]?.name).toBe('Meskel Square');

    const typoAddis = rankAndDedupePlaces('Adis', [
      ...ETHIOPIA_POPULAR_PLACES,
      {
        id: 'osm-adis-hamlet',
        name: 'Adis',
        subtitle: 'Tigray, Ethiopia',
        label: 'Adis, Tigray',
        lat: 14.1,
        lng: 38.9,
        source: 'osm',
      },
    ]);
    expect(typoAddis.slice(0, 3).some((r) => r.name === 'Addis Ababa')).toBe(true);

    const typoMekelle = rankAndDedupePlaces('Mekele', ETHIOPIA_POPULAR_PLACES);
    expect(typoMekelle[0]?.name).toBe('Mekelle');
  });

  it('prioritizes frequent trip locations and deduplicates nearby identical names', () => {
    const customCandidates: PlaceCandidate[] = [
      ...ETHIOPIA_POPULAR_PLACES,
      {
        id: 'freq-1',
        name: 'Bole Medhanialem',
        subtitle: 'Frequent RideMate location (12 trips)',
        label: 'Bole Medhanialem',
        lat: 8.99741,
        lng: 38.78681,
        source: 'frequent',
        usageCount: 12,
      },
      {
        id: 'osm-dup',
        name: 'Bole Medhanialem',
        subtitle: 'Bole, Addis Ababa',
        label: 'Bole Medhanialem',
        lat: 8.99742,
        lng: 38.78682,
        source: 'osm',
      },
    ];

    const results = rankAndDedupePlaces('Bole Med', customCandidates);
    const matching = results.filter((r) => r.name === 'Bole Medhanialem');
    expect(matching).toHaveLength(1);
    expect(matching[0].usageCount).toBe(12);
  });
});
