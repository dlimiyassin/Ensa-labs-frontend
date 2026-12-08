import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, distinctUntilChanged, map, of, shareReplay, switchMap, tap } from 'rxjs';

import { PageHeroComponent } from '../../../shared/components/page-hero/page-hero';
import { LabsService } from '../../../core/services/labs.service';
import { ProductionsService } from '../../../core/services/productions.service';
import {
  FormationDTO,
  LabSummaryDTO,
  ProductionDTO,
  PublicationDTO,
  PublicationType,
  ScientificEventDTO,
  ScientificEventType,
  ThesisDTO
} from '../../../core/models/api.models';
import { doiLabel, doiUrl, publicationSupport } from '../../../core/utils/publication-links';
import { TabsComponent, TabItem } from '../../../shared/components/public/tabs/tabs';
import { FilterBarComponent, FilterField } from '../../../shared/components/public/filter-bar/filter-bar';
import { EmptyStateComponent } from '../../../shared/components/public/empty-state/empty-state';
import { SectionTitleComponent } from '../../../shared/components/public/section-title/section-title';
import { SpinnerComponent } from '../../../shared/components/public/spinner/spinner';
import { FORMATION_LEVEL_LABELS, FORMATION_TYPE_LABELS } from '../../private/shared/labels';

/**
 * One component for the three public pages of a lab's output, each with its own address:
 * /publications/:lab, /evenements/:lab and /formations/:lab (route data "page").
 */
export type ProductionPage = 'publications' | 'evenements' | 'formations';

interface GroupedEntry<T> {
  readonly year: string;
  readonly entries: readonly T[];
}

interface EventSection {
  readonly type: ScientificEventType;
  readonly title: string;
  readonly empty: string;
  readonly events: readonly ScientificEventDTO[];
}

interface PageConfig {
  readonly title: string;
  readonly subtitle: string;
  readonly tabs: readonly TabItem[];
}

const PAGES: Record<ProductionPage, PageConfig> = {
  publications: {
    title: 'Publications',
    subtitle: 'Articles scientifiques, livres, chapitres et communications de conférence.',
    /** Articles first: the page opens on them. */
    tabs: [
      { id: 'articles', label: 'Articles scientifiques' },
      { id: 'livres', label: 'Livres' },
      { id: 'chapitres', label: 'Chapitres / Conférences' }
    ]
  },
  evenements: {
    title: 'Événements scientifiques',
    subtitle: 'Conférences, séminaires, workshops et journées doctorales organisés par le laboratoire.',
    tabs: []
  },
  formations: {
    title: 'Formations',
    subtitle: 'Masters et formations doctorales rattachés au laboratoire.',
    tabs: [
      { id: 'masters', label: 'Masters' },
      { id: 'doctorat', label: 'Formations doctorales' }
    ]
  }
};

/** Publication type shown by each tab of the publications page. */
const PUBLICATION_TAB_TYPES: Record<string, PublicationType> = {
  livres: 'BOOK',
  chapitres: 'CHAPTER_CONFERENCE',
  articles: 'ARTICLE'
};

/** Sections of the events page, in display order. */
const EVENT_SECTIONS: readonly { type: ScientificEventType; title: string; empty: string }[] = [
  { type: 'CONFERENCE', title: 'Conférences', empty: 'Aucune conférence.' },
  { type: 'SEMINAR', title: 'Séminaires', empty: 'Aucun séminaire.' },
  { type: 'WORKSHOP', title: 'Workshops (ateliers scientifiques)', empty: 'Aucun workshop.' },
  { type: 'DOCTORAL_DAY', title: 'Journées doctorales', empty: 'Aucune journée doctorale.' }
];

const EMPTY_FILTERS: Record<string, string> = { year: '', author: '', supervisor: '', status: '' };

const THESIS_STATUS_DEFENDED = 'Soutenue';
const THESIS_STATUS_ONGOING = 'En cours';

@Component({
  selector: 'app-productions',
  imports: [PageHeroComponent, TabsComponent, FilterBarComponent, EmptyStateComponent, SectionTitleComponent, SpinnerComponent, DatePipe, NgTemplateOutlet],
  templateUrl: './productions.html',
  styleUrl: './productions.css',
})
export class Productions {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly labsService = inject(LabsService);
  private readonly productionsService = inject(ProductionsService);

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly filters = signal<Record<string, string>>({ ...EMPTY_FILTERS });

  protected readonly formationTypeLabels: Record<string, string> = FORMATION_TYPE_LABELS;
  protected readonly doiUrl = doiUrl;
  protected readonly doiLabel = doiLabel;
  protected readonly support = publicationSupport;

  protected readonly page = toSignal(
    this.route.data.pipe(map((data) => (data['page'] as ProductionPage | undefined) ?? 'publications')),
    { initialValue: 'publications' as ProductionPage }
  );
  protected readonly config = computed(() => PAGES[this.page()]);

  /** One request for the light lab list (names only), shared by the lab buttons and the data loading. */
  private readonly labs$ = this.labsService.findSummaries().pipe(catchError(() => of<LabSummaryDTO[]>([])), shareReplay(1));
  protected readonly labs = toSignal(this.labs$, { initialValue: [] });
  private readonly labRouteCode = toSignal(this.route.paramMap.pipe(
    map((params) => (params.get('code') ?? '').trim()),
    distinctUntilChanged()
  ), { initialValue: '' });
  private readonly routeFragment = toSignal(this.route.fragment, { initialValue: null });

  protected readonly selectedLab = computed(() => {
    const labs = this.labs();
    if (labs.length === 0) return null;
    return this.findLabByRouteCode(this.labRouteCode(), labs) ?? labs[0];
  });

  protected readonly labCode = computed(() => this.labIdentifier(this.selectedLab()));

  /** Tab of the current page named by the URL fragment, or the page's first tab. */
  protected readonly activeTab = computed(() => {
    const tabs = this.config().tabs;
    if (tabs.length === 0) return '';
    const fragment = this.tabAlias((this.routeFragment() ?? '').toLowerCase());
    return tabs.some((tab) => tab.id === fragment) ? fragment : tabs[0].id;
  });

  protected readonly heroTitle = computed(() => {
    const lab = this.selectedLab();
    const labName = lab?.titleFr || lab?.acronym || this.labCode();
    return labName ? `${this.config().title} — ${labName}` : this.config().title;
  });

  protected readonly production = toSignal(combineLatest([
    this.route.paramMap.pipe(map((params) => (params.get('code') ?? '').trim()), distinctUntilChanged()),
    this.labs$
  ]).pipe(
    tap(() => {
      this.loading.set(true);
      this.error.set('');
    }),
    map(([paramsCode, labs]) => this.findLabByRouteCode(paramsCode, labs) ?? labs[0] ?? null),
    switchMap((lab) => !lab?.acronym ? of<ProductionDTO | null>(null) : this.productionsService.findByLabAcronym(lab.acronym).pipe(
      catchError(() => {
        this.error.set('Impossible de charger les données du laboratoire.');
        return of<ProductionDTO | null>(null);
      })
    )),
    tap(() => this.loading.set(false))
  ), { initialValue: null });

  private readonly publications = computed(() => this.production()?.publications ?? []);
  private readonly theses = computed(() => this.production()?.theses ?? []);
  private readonly events = computed(() => this.production()?.events ?? []);
  private readonly formations = computed(() => this.production()?.formations ?? []);

  protected readonly filterFields = computed<readonly FilterField[]>(() => {
    switch (this.page()) {
      case 'publications': {
        const ofTab = this.publicationsOfTab();
        return [
          { key: 'year', label: 'Année', options: this.years(ofTab.map((p) => String(p.publicationYear ?? ''))) },
          { key: 'author', label: 'Auteur', options: this.distinct(ofTab.flatMap((p) => p.authors ?? [])) }
        ];
      }
      case 'evenements':
        return [{ key: 'year', label: 'Année', options: this.years(this.events().map((e) => this.yearOf(e.startDate))) }];
      case 'formations':
        return this.activeTab() === 'doctorat'
          ? [
            {
              key: 'supervisor', label: 'Encadrant',
              options: this.distinct(this.theses().flatMap((t) => [t.supervisor, t.coSupervisor])).sort((a, b) => a.localeCompare(b))
            },
            { key: 'status', label: 'Statut', options: [THESIS_STATUS_DEFENDED, THESIS_STATUS_ONGOING] }
          ]
          : [];
    }
  });

  // --- Publications -------------------------------------------------------------------------

  private readonly publicationsOfTab = computed(() => {
    const type = PUBLICATION_TAB_TYPES[this.activeTab()];
    return this.publications().filter((item) => item.type === type);
  });

  protected readonly publicationGroups = computed<GroupedEntry<PublicationDTO>[]>(() => {
    const { year, author } = this.filters();
    const items = this.publicationsOfTab().filter((item) => (!year || String(item.publicationYear ?? '') === year)
      && (!author || (item.authors ?? []).includes(author)));
    return this.groupByYear(items);
  });

  protected readonly publicationCount = computed(() =>
    this.publicationGroups().reduce((total, group) => total + group.entries.length, 0));

  protected readonly publicationEmpty = computed(() => {
    switch (this.activeTab()) {
      case 'livres': return 'Aucun livre pour ces filtres.';
      case 'chapitres': return 'Aucun chapitre ni communication de conférence pour ces filtres.';
      default: return 'Aucun article pour ces filtres.';
    }
  });

  // --- Events --------------------------------------------------------------------------------

  protected readonly eventSections = computed<EventSection[]>(() => {
    const { year } = this.filters();
    const events = this.events()
      .filter((event) => !year || this.yearOf(event.startDate) === year)
      .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''));
    return EVENT_SECTIONS.map((section) => ({ ...section, events: events.filter((event) => event.type === section.type) }));
  });

  // --- Formations ----------------------------------------------------------------------------

  protected readonly masters = computed(() => this.formations().filter((formation) => formation.level === 'MASTER'));
  /** Doctoral-level trainings, shown with the theses. */
  protected readonly doctoralFormations = computed(() => this.formations().filter((formation) => formation.level === 'DOCTORAT'));
  /** Formations of another level, listed after the masters so none is hidden. */
  protected readonly otherFormations = computed(() => this.formations()
    .filter((formation) => formation.level !== 'MASTER' && formation.level !== 'DOCTORAT'));

  protected readonly defendedTheses = computed(() => this.filters()['status'] === THESIS_STATUS_ONGOING ? [] : this.filterTheses(this.theses())
    .filter((thesis) => thesis.status === 'DEFENDED')
    .sort((a, b) => (b.defenseDate ?? '').localeCompare(a.defenseDate ?? '')));

  protected readonly ongoingTheses = computed(() => this.filters()['status'] === THESIS_STATUS_DEFENDED ? [] : this.filterTheses(this.theses())
    .filter((thesis) => thesis.status !== 'DEFENDED')
    .sort((a, b) => (b.registrationYear ?? 0) - (a.registrationYear ?? 0)));

  // --- Navigation ----------------------------------------------------------------------------

  /*
   * Lab and tab changes carry the tab as URL fragment: the router then tries to scroll to that
   * anchor, which does not exist here, instead of jumping back to the top of the page.
   */
  protected selectLab(code: string): void {
    this.router.navigate(['/', this.page(), code], { fragment: this.activeTab() || undefined });
  }

  protected selectTab(tabId: string): void {
    this.router.navigate([], { relativeTo: this.route, fragment: tabId, replaceUrl: true });
  }

  protected updateFilter(event: { key: string; value: string }): void {
    this.filters.update((current) => ({ ...current, [event.key]: event.value }));
  }

  /** Filters belong to one tab: switching page or tab (from the page or the navbar) clears them. */
  private readonly resetFiltersOnTabChange = effect(() => {
    this.page();
    this.activeTab();
    this.filters.set({ ...EMPTY_FILTERS });
  });

  /** No lab or an unknown lab in the address: show the first lab, keeping the tab. */
  private readonly normalizeLabRoute = effect(() => {
    const selectedCode = this.labCode();
    if (!selectedCode) return;
    const rawCode = this.labRouteCode().toLowerCase();
    const isKnownLab = this.labs().some((lab) => this.labIdentifier(lab).toLowerCase() === rawCode);
    if (!isKnownLab) {
      this.router.navigate(['/', this.page(), selectedCode], {
        fragment: this.routeFragment() || undefined,
        replaceUrl: true
      });
    }
  });

  // --- Display helpers -----------------------------------------------------------------------

  /** "Authors — Title" (the support and the DOI are shown under it). */
  protected publicationLine(item: PublicationDTO): string {
    const authors = (item.authors ?? []).join(', ');
    return `${authors ? authors + ' — ' : ''}${item.title ?? 'Sans titre'}`;
  }

  /** "Encadrant : X · Co-encadrant : Y" (each part only when filled). */
  protected supervision(thesis: ThesisDTO): string {
    return [
      thesis.supervisor ? `Encadrant : ${thesis.supervisor}` : '',
      thesis.coSupervisor ? `Co-encadrant : ${thesis.coSupervisor}` : ''
    ].filter(Boolean).join(' · ');
  }

  protected eventEnd(event: ScientificEventDTO): string | null {
    return event.endDate && event.endDate !== event.startDate ? event.endDate : null;
  }

  protected formationMeta(formation: FormationDTO): string {
    return [
      formation.level ? FORMATION_LEVEL_LABELS[formation.level] : '',
      formation.speciality ?? '',
      formation.duration ?? ''
    ].filter(Boolean).join(' · ');
  }

  private filterTheses(items: readonly ThesisDTO[]): ThesisDTO[] {
    const { supervisor } = this.filters();
    return items.filter((item) => !supervisor || item.supervisor === supervisor || item.coSupervisor === supervisor);
  }

  private groupByYear(items: readonly PublicationDTO[]): GroupedEntry<PublicationDTO>[] {
    const byYear = new Map<string, PublicationDTO[]>();
    for (const item of items) {
      const year = String(item.publicationYear ?? 'Sans année');
      byYear.set(year, [...(byYear.get(year) ?? []), item]);
    }
    return Array.from(byYear.entries())
      .sort(([a], [b]) => Number(b) - Number(a))
      .map(([year, entries]) => ({ year, entries }));
  }

  /** Other spellings of a tab accepted in the address (#theses, #master...). */
  private tabAlias(fragment: string): string {
    switch (fragment) {
      case 'livre': return 'livres';
      case 'chapitre':
      case 'conferences':
      case 'conférences': return 'chapitres';
      case 'article': return 'articles';
      case 'master': return 'masters';
      case 'theses':
      case 'thèses':
      case 'doctorales': return 'doctorat';
      default: return fragment;
    }
  }

  private yearOf(date: string | null | undefined): string {
    return date ? date.slice(0, 4) : '';
  }

  private years(values: readonly string[]): string[] {
    return this.distinct(values).sort((a, b) => Number(b) - Number(a));
  }

  private distinct(values: readonly (string | null | undefined)[]): string[] {
    return [...new Set(values.map((value) => (value ?? '').trim()).filter(Boolean))];
  }

  private labIdentifier(lab: LabSummaryDTO | null | undefined): string {
    return ((lab as { code?: string } | null)?.code ?? lab?.acronym ?? '').trim();
  }

  private findLabByRouteCode(routeCode: string, labs: readonly LabSummaryDTO[]): LabSummaryDTO | null {
    const normalized = routeCode.trim().toLowerCase();
    if (!normalized) return null;
    return labs.find((lab) => [this.labIdentifier(lab), lab.acronym ?? '', lab.titleFr ?? '', lab.titleEn ?? '']
      .map((item) => item.trim().toLowerCase())
      .includes(normalized)) ?? null;
  }
}
