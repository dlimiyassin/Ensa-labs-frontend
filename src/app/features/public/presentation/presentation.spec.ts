import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { LabSummaryDTO, PublicationDTO } from '../../../core/models/api.models';
import { LabDirectoryService } from '../../../core/services/lab-directory.service';
import { PublicationsService } from '../../../core/services/publications.service';
import { Presentation } from './presentation';

/**
 * Regression test: scrolling to « Chiffres clés » before the data has arrived used to
 * animate the counters to 0 and leave them there until a refresh.
 */
describe('Presentation key figures', () => {
  let observerCallbacks: IntersectionObserverCallback[];
  let publications$: Subject<PublicationDTO[]>;
  const summaries = signal<LabSummaryDTO[]>([]);
  const loaded = signal(false);

  beforeEach(() => {
    observerCallbacks = [];
    publications$ = new Subject<PublicationDTO[]>();
    summaries.set([]);
    loaded.set(false);

    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) {
        observerCallbacks.push(callback);
      }
      observe(): void {}
      disconnect(): void {}
    });
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
    // Animation frames come right away but 1.5 s apart: one frame ends the counter animation.
    let now = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => {
      now += 1500;
      callback(now);
    }, 0));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    TestBed.configureTestingModule({
      imports: [Presentation],
      providers: [
        provideRouter([]),
        { provide: LabDirectoryService, useValue: { summaries, loaded, failed: signal(false), labs: signal([]) } },
        { provide: PublicationsService, useValue: { findAll: () => publications$ } }
      ]
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function figureTexts(element: HTMLElement): string[] {
    return [...element.querySelectorAll('.figure-value')].map((node) => node.textContent?.trim() ?? '');
  }

  function showFiguresBand(): void {
    // The key-figures observer is the component's own, created after its children's (last one).
    const keyFiguresObserver = observerCallbacks[observerCallbacks.length - 1];
    keyFiguresObserver([{ isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry], {} as IntersectionObserver);
  }

  it('waits for the data, then counts up to the real values', async () => {
    const fixture = TestBed.createComponent(Presentation);
    fixture.detectChanges();
    await fixture.whenStable();

    showFiguresBand();
    fixture.detectChanges();
    expect(figureTexts(fixture.nativeElement)).toEqual(['', '', '', '']);
    expect(fixture.nativeElement.querySelectorAll('.figure-value .skeleton').length).toBe(4);

    summaries.set([
      { acronym: 'LaRESI', membersCount: 18, axes: ['IA', 'IoT'] },
      { acronym: 'LRSTA', membersCount: 13, axes: ['Matériaux'] }
    ]);
    loaded.set(true);
    publications$.next([{ id: 'p1', title: 'A' }, { id: 'p2', title: 'B' }, { id: 'p3', title: 'C' }]);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();

    expect(figureTexts(fixture.nativeElement)).toEqual(['2+', '31+', '3+', '3+']);
  });

  it('shows placeholders for labs, axes and publications while loading', () => {
    const fixture = TestBed.createComponent(Presentation);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelectorAll('.labs-editorial-list .skeleton--media').length).toBe(2);
    expect(element.querySelectorAll('.axes-grid .axis-item[aria-hidden]').length).toBe(4);
    expect(element.querySelectorAll('.publications-list .publication-row[aria-hidden]').length).toBe(5);
  });
});
