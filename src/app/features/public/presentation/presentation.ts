import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  ViewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { HeroCarouselComponent } from './hero-carousel/hero-carousel';
import { GlobalAnimationName } from '../../../shared/animations/animations';
import { ViewportAnimateDirective } from '../../../shared/animations/viewport-animate.directive';
import { LabDirectoryService } from '../../../core/services/lab-directory.service';
import { PublicationsService } from '../../../core/services/publications.service';
import { LabSummaryDTO, PublicationDTO } from '../../../core/models/api.models';
import { SectionLinkComponent } from '../../../shared/components/public/section-link/section-link';

interface KeyFigureModel {
  readonly label: string;
  readonly value: number;
}

interface ResearchAxisModel {
  readonly title: string;
  readonly description: string;
  readonly labAcronym: string;
}

interface LaboratorySectionModel {
  readonly name: string;
  readonly domain: string;
  readonly description: string;
  readonly image: string;
  readonly enterAnimation: GlobalAnimationName;
}

interface PublicationHighlightModel {
  readonly id: string;
  readonly title: string;
  readonly year: number | null;
  readonly meta: string;
}

const COUNTER_DURATION_MS = 1200;

@Component({
  selector: 'app-presentation',
  imports: [
    HeroCarouselComponent,
    ViewportAnimateDirective,
    RouterLink,
    SectionLinkComponent
  ],
  templateUrl: './presentation.html',
  styleUrl: './presentation.css'
})
export class Presentation implements AfterViewInit, OnDestroy {
  @ViewChild('keyFiguresSection')
  private keyFiguresSection?: ElementRef<HTMLElement>;

  private readonly labDirectory = inject(LabDirectoryService);
  private readonly publicationsService = inject(PublicationsService);

  private keyFiguresObserver?: IntersectionObserver;
  private counterFrameId: number | null = null;

  /** Placeholders are shown until each source has answered. */
  protected readonly labsReady = this.labDirectory.loaded;
  private readonly publicationsData = toSignal<PublicationDTO[] | null>(
    this.publicationsService.findAll().pipe(catchError(() => of<PublicationDTO[]>([]))),
    { initialValue: null }
  );
  protected readonly publicationsReady = computed(() => this.publicationsData() !== null);
  protected readonly dataError = computed(() => this.labDirectory.failed() ? 'Certaines données n’ont pas pu être chargées.' : '');

  /** Number of placeholder blocks per section. */
  protected readonly placeholders = { labs: [0, 1], axes: [0, 1, 2, 3], publications: [0, 1, 2, 3, 4] };

  private readonly figuresVisible = signal(false);
  protected readonly displayedFigures = signal<Record<string, number>>({});

  protected readonly labs = computed<readonly LaboratorySectionModel[]>(() =>
    this.labDirectory.summaries().slice(0, 2).map((lab, index) => ({
      name: (lab.acronym ?? `LAB-${index + 1}`).trim(),
      domain: (lab.titleFr ?? lab.titleEn ?? 'Structure de recherche').trim(),
      description: this.buildLabDescription(lab),
      image: this.resolveLabImage(lab.acronym, index),
      enterAnimation: 'fadeIn'
    })));

  protected readonly keyFigures = computed<readonly KeyFigureModel[]>(() => {
    const labs = this.labDirectory.summaries();
    return [
      { label: 'Laboratoires actifs', value: labs.length },
      { label: 'Chercheurs actifs', value: labs.reduce((sum, lab) => sum + (lab.membersCount ?? 0), 0) },
      { label: 'Publications indexées', value: this.publicationsData()?.length ?? 0 },
      { label: 'Axes de recherche', value: labs.reduce((sum, lab) => sum + (lab.axes?.length ?? 0), 0) }
    ];
  });

  protected readonly figuresReady = computed(() => this.labsReady() && this.publicationsReady());

  protected readonly researchAxes = computed<readonly ResearchAxisModel[]>(() =>
    this.labDirectory.summaries()
      .flatMap((lab) => (lab.axes ?? []).map((title) => ({ title, labAcronym: lab.acronym ?? '' })))
      .slice(0, 4)
      .map(({ title, labAcronym }) => ({
        title: title.trim(),
        description: `Axe porté par le laboratoire ${labAcronym}.`,
        labAcronym
      })));

  protected readonly latestPublications = computed<readonly PublicationHighlightModel[]>(() =>
    [...(this.publicationsData() ?? [])]
      .sort((a, b) => (b.publicationYear ?? 0) - (a.publicationYear ?? 0))
      .slice(0, 5)
      .map((item) => ({
        id: item.id ?? `${item.title ?? 'publication'}-${item.publicationYear ?? 'na'}`,
        title: (item.title ?? 'Sans titre').trim(),
        year: item.publicationYear ?? null,
        meta: (item.journal ?? item.containerTitle ?? item.publisher ?? 'Publication scientifique').trim()
      })));

  constructor() {
    // Counters run once the band is on screen AND the data has arrived; if the numbers
    // change afterwards they move to the new value instead of staying stale.
    effect(() => {
      if (!this.figuresVisible() || !this.figuresReady()) return;
      const targets = this.keyFigures();
      untracked(() => this.animateFiguresTo(targets));
    });
  }

  ngAfterViewInit(): void {
    const element = this.keyFiguresSection?.nativeElement;
    if (!element || typeof IntersectionObserver === 'undefined') {
      this.figuresVisible.set(true);
      return;
    }
    this.keyFiguresObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        this.figuresVisible.set(true);
        this.keyFiguresObserver?.disconnect();
      }
    }, { threshold: 0.35 });
    this.keyFiguresObserver.observe(element);
  }

  ngOnDestroy(): void {
    this.keyFiguresObserver?.disconnect();
    this.cancelCounter();
  }

  protected figureValue(figure: KeyFigureModel): string {
    return (this.displayedFigures()[figure.label] ?? 0).toLocaleString('fr-FR');
  }

  private animateFiguresTo(targets: readonly KeyFigureModel[]): void {
    this.cancelCounter();
    const from = this.displayedFigures();
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.displayedFigures.set(Object.fromEntries(targets.map((figure) => [figure.label, figure.value])));
      return;
    }
    const startedAt = performance.now();
    const step = (timestamp: number): void => {
      const progress = Math.min((timestamp - startedAt) / COUNTER_DURATION_MS, 1);
      const eased = 1 - (1 - progress) ** 3;
      this.displayedFigures.set(Object.fromEntries(targets.map((figure) => {
        const start = from[figure.label] ?? 0;
        return [figure.label, Math.round(start + (figure.value - start) * eased)];
      })));
      this.counterFrameId = progress < 1 ? requestAnimationFrame(step) : null;
    };
    this.counterFrameId = requestAnimationFrame(step);
  }

  private cancelCounter(): void {
    if (this.counterFrameId !== null) {
      cancelAnimationFrame(this.counterFrameId);
      this.counterFrameId = null;
    }
  }

  private buildLabDescription(lab: LabSummaryDTO): string {
    const title = lab.titleFr ?? lab.titleEn ?? lab.acronym ?? 'Ce laboratoire';
    const university = lab.university ? `rattaché à ${lab.university}` : 'inscrit dans un écosystème académique structurant';
    const program = lab.program ? `Le programme ${lab.program} encadre ses priorités scientifiques.` : '';

    return `${title} est ${university}. ${program}`.trim();
  }

  private resolveLabImage(acronym: string | undefined, index: number): string {
    if (acronym === 'LRSTA') return 'images/labs/lab1-mobile.webp';
    if (acronym === 'LaRESI') return 'images/labs/lab2-mobile.webp';
    return index % 2 === 0 ? 'images/labs/lab1-mobile.webp' : 'images/labs/lab2-mobile.webp';
  }
}
