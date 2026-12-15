import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductionCard } from './production-card';

describe('ProductionCard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ProductionCard], providers: [provideRouter([])] });
  });

  it('preserves the citation and DOI without wrapping the whole article in a link', () => {
    const fixture = TestBed.createComponent(ProductionCard);
    fixture.componentRef.setInput('entry', { publication: {
      type: 'ARTICLE', title: 'Énergie', authors: ['A', 'B'], publicationYear: 2026,
      journal: 'Sciences', volume: '2', pageStart: '8', pageEnd: '16', doi: '10.1234/example'
    } });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Sciences, vol. 2, pp. 8–16');
    expect(root.textContent).toContain('A, B');
    expect(root.querySelector('footer a')?.getAttribute('href')).toBe('https://doi.org/10.1234/example');
    expect(root.querySelector('h3 a')).toBeNull();
  });

  it('links the homepage preview only to the publication list', () => {
    const fixture = TestBed.createComponent(ProductionCard);
    fixture.componentRef.setInput('entry', { publication: { title: 'Étude', doi: '10.1234/example' } });
    fixture.componentRef.setInput('preview', true);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('a').length).toBe(1);
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/publications');
  });

  it('omits empty fields and shows a single date for a one-day event', () => {
    const fixture = TestBed.createComponent(ProductionCard);
    fixture.componentRef.setInput('entry', { event: {
      title: 'Atelier', startDate: '2026-04-15', endDate: '2026-04-15', link: ' '
    } });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('.subtitle')?.textContent?.trim()).toBe('15/04/2026');
    expect(root.querySelector('footer, .details, .meta')).toBeNull();
  });

  it('keeps programme links and formation details when available', () => {
    const fixture = TestBed.createComponent(ProductionCard);
    fixture.componentRef.setInput('entry', { formation: {
      title: 'Mathématiques', level: 'MASTER', speciality: 'Analyse', duration: '2 ans', link: 'https://example.org/master'
    } });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('Master');
    expect(root.textContent).toContain('Analyse · 2 ans');
    expect(root.querySelector('footer a')?.getAttribute('href')).toBe('https://example.org/master');
  });
});
