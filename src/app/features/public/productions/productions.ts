import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { PageHeroComponent } from '../../../shared/components/page-hero/page-hero';
import { LabsService } from '../../../core/services/labs.service';
import { ProductionsService } from '../../../core/services/productions.service';
import {
  FormationDTO,
  LabDTO,
  ProductionDTO,
  PublicationDTO,
  PublicationType,
  ScientificEventDTO,
  ThesisDTO
} from '../../../core/models/api.models';
import { doiLabel, doiUrl, publicationSupport } from '../../../core/utils/publication-links';
import { TabsComponent, TabItem } from '../../../shared/components/public/tabs/tabs';
import { FilterBarComponent, FilterField } from '../../../shared/components/public/filter-bar/filter-bar';
import { EmptyStateComponent } from '../../../shared/components/public/empty-state/empty-state';
import { SectionTitleComponent } from '../../../shared/components/public/section-title/section-title';
import { SpinnerComponent } from '../../../shared/components/public/spinner/spinner';
import {
  EVENT_TYPE_LABELS,
  FORMATION_LEVEL_LABELS,
  FORMATION_TYPE_LABELS,
  PUBLICATION_TYPE_LABELS
} from '../../private/shared/labels';

interface GroupedEntry<T> {
  readonly year: string;
  readonly entries: readonly T[];
}

interface PublicationSection {
  readonly type: PublicationType;
  readonly title: string;
  readonly count: number;
  readonly groups: GroupedEntry<PublicationDTO>[];
}

type ProductionTab = 'publications' | 'theses' | 'evenements' | 'formations';

const EMPTY_FILTERS: Record<string, string> = { year: '', type: '', author: '', supervisor: '', status: '', level: '' };

const THESIS_STATUS_DEFENDED = 'Soutenue';
const THESIS_STATUS_ONGOING = 'En cours';

/** Plural titles of the publication sections, in display order. */
const PUBLICATION_SECTIONS: readonly { type: PublicationType; title: string }[] = [
  { type: 'ARTICLE', title: 'Articles' },
  { type: 'BOOK', title: 'Livres' },
  { type: 'CHAPTER_CONFERENCE', title: 'Chapitres / Conférences' }
];

@Component({
  selector: 'app-productions',
  imports: [PageHeroComponent, TabsComponent, FilterBarComponent, EmptyStateComponent, SectionTitleComponent, SpinnerComponent, DatePipe],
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
  protected readonly activeTab = signal<ProductionTab>('publications');
  protected readonly filters = signal<Record<string, string>>({ ...EMPTY_FILTERS });

  protected readonly tabs: readonly TabItem[] = [
    { id: 'publications', label: 'Publications scientifiques' },
    { id: 'theses', label: 'Thèses' },
    { id: 'evenements', label: 'Événements scientifiques' },
    { id: 'formations', label: 'Formations' }
  ];

  protected readonly eventTypeLabels: Record<string, string> = EVENT_TYPE_LABELS;
  protected readonly formationTypeLabels: Record<string, string> = FORMATION_TYPE_LABELS;
  protected readonly formationLevelLabels: Record<string, string> = FORMATION_LEVEL_LABELS;
  protected readonly doiUrl = doiUrl;
  protected readonly doiLabel = doiLabel;
  protected readonly support = publicationSupport;

  protected readonly labs = toSignal(this.labsService.findAll().pipe(catchError(() => of<LabDTO[]>([]))), { initialValue: [] });
  private readonly labRouteCode = toSignal(this.route.paramMap.pipe(
    map((params) => (params.get('code') ?? '').trim()),
    distinctUntilChanged()
  ), { initialValue: '' });
  private readonly routeFragment = toSignal(this.route.fragment, { initialValue: null });

  protected readonly selectedLab = computed(() => {
    const labs = this.labs();
    const routeCode = this.labRouteCode();
    if (labs.length === 0) return null;

    return this.findLabByRouteCode(routeCode, labs) ?? labs[0];
  });

  protected readonly labCode = computed(() => this.labIdentifier(this.selectedLab()));

  protected readonly production = toSignal(combineLatest([
    this.route.paramMap.pipe(map((params) => (params.get('code') ?? '').trim()), distinctUntilChanged()),
    this.labsService.findAll().pipe(catchError(() => of<LabDTO[]>([])))
  ]).pipe(
    tap(() => {
      this.loading.set(true);
      this.error.set('');
    }),
    map(([paramsCode, labs]) => this.findLabByRouteCode(paramsCode, labs) ?? labs[0] ?? null),
    switchMap((lab) => !lab?.acronym ? of<ProductionDTO | null>(null) : this.productionsService.findByLabAcronym(lab.acronym).pipe(
      catchError(() => {
        this.error.set('Impossible de charger les productions.');
        return of<ProductionDTO | null>(null);
      })
    )),
    tap(() => this.loading.set(false))
  ), { initialValue: null });

  protected readonly filterFields = computed<readonly FilterField[]>(() => {
    switch (this.activeTab()) {
      case 'theses':
        return [
          { key: 'supervisor', label: 'Encadrant', options: this.distinct(this.theses().map((t) => t.supervisor)) },
          { key: 'status', label: 'Statut', options: [THESIS_STATUS_DEFENDED, THESIS_STATUS_ONGOING] }
        ];
      case 'evenements':
        return [
          { key: 'year', label: 'Année', options: this.years(this.events().map((e) => this.yearOf(e.startDate))) },
          { key: 'type', label: 'Type', options: this.distinct(this.events().map((e) => e.type ? EVENT_TYPE_LABELS[e.type] : '')) }
        ];
      case 'formations':
        return [
          { key: 'type', label: 'Type', options: this.distinct(this.formations().map((f) => f.type ? FORMATION_TYPE_LABELS[f.type] : '')) },
          { key: 'level', label: 'Niveau', options: this.distinct(this.formations().map((f) => f.level ? FORMATION_LEVEL_LABELS[f.level] : '')) }
        ];
      default:
        return [
          { key: 'year', label: 'Année', options: this.years(this.publications().map((p) => String(p.publicationYear ?? ''))) },
          { key: 'type', label: 'Type', options: this.distinct(this.publications().map((p) => p.type ? PUBLICATION_TYPE_LABELS[p.type] : '')) },
          { key: 'author', label: 'Auteur', options: this.distinct(this.publications().flatMap((p) => p.authors ?? [])) }
        ];
    }
  });

  private readonly publications = computed(() => this.production()?.publications ?? []);
  private readonly theses = computed(() => this.production()?.theses ?? []);
  private readonly events = computed(() => this.production()?.events ?? []);
  private readonly formations = computed(() => this.production()?.formations ?? []);

  /** Publications by type (articles, books, chapters / conferences), each grouped by year. */
  protected readonly publicationSections = computed<PublicationSection[]>(() => {
    const items = this.filterPublications(this.publications());
    return PUBLICATION_SECTIONS
      .map(({ type, title }) => {
        const ofType = items.filter((item) => item.type === type);
        return { type, title, count: ofType.length, groups: this.groupByYear(ofType) };
      })
      .filter((section) => section.count > 0);
  });

  protected readonly defendedTheses = computed(() => this.filters()['status'] === THESIS_STATUS_ONGOING ? [] : this.filterTheses(this.theses())
    .filter((thesis) => thesis.status === 'DEFENDED')
    .sort((a, b) => (b.defenseDate ?? '').localeCompare(a.defenseDate ?? '')));

  protected readonly ongoingTheses = computed(() => this.filters()['status'] === THESIS_STATUS_DEFENDED ? [] : this.filterTheses(this.theses())
    .filter((thesis) => thesis.status !== 'DEFENDED')
    .sort((a, b) => (b.registrationYear ?? 0) - (a.registrationYear ?? 0)));

  protected readonly filteredEvents = computed(() => {
    const { year, type } = this.filters();
    return this.events().filter((event) => (!year || this.yearOf(event.startDate) === year)
      && (!type || (event.type && EVENT_TYPE_LABELS[event.type]) === type));
  });

  protected readonly filteredFormations = computed(() => {
    const { type, level } = this.filters();
    return this.formations().filter((formation) => (!type || (formation.type && FORMATION_TYPE_LABELS[formation.type]) === type)
      && (!level || (formation.level && FORMATION_LEVEL_LABELS[formation.level]) === level));
  });

  /*
   * Lab and tab changes always carry the tab as URL fragment ("#publications" too): the router
   * then tries to scroll to that anchor, which does not exist here, instead of jumping back to
   * the top of the page as it does for a navigation without fragment.
   */
  protected selectLab(code: string): void {
    this.router.navigate(['/production', code], { fragment: this.activeTab() });
  }

  protected selectTab(tabId: string): void {
    const nextTab = tabId as ProductionTab;
    this.activeTab.set(nextTab);
    this.filters.set({ ...EMPTY_FILTERS });
    this.router.navigate([], {
      relativeTo: this.route,
      fragment: nextTab,
      replaceUrl: true
    });
  }

  protected updateFilter(event: { key: string; value: string }): void {
    this.filters.update((current) => ({ ...current, [event.key]: event.value }));
  }

  /** "Authors — Title" (the support and the DOI are shown under it). */
  protected publicationLine(item: PublicationDTO): string {
    const authors = (item.authors ?? []).join(', ');
    return `${authors ? authors + ' — ' : ''}${item.title ?? 'Sans titre'}`;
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

  private filterPublications(items: readonly PublicationDTO[]): PublicationDTO[] {
    const { year, type, author } = this.filters();
    return items.filter((item) => (!year || String(item.publicationYear ?? '') === year)
      && (!type || (item.type && PUBLICATION_TYPE_LABELS[item.type]) === type)
      && (!author || (item.authors ?? []).includes(author)));
  }

  private filterTheses(items: readonly ThesisDTO[]): ThesisDTO[] {
    const { supervisor } = this.filters();
    return items.filter((item) => !supervisor || (item.supervisor ?? '') === supervisor);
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

  private yearOf(date: string | null | undefined): string {
    return date ? date.slice(0, 4) : '';
  }

  private years(values: readonly string[]): string[] {
    return this.distinct(values).sort((a, b) => Number(b) - Number(a));
  }

  private distinct(values: readonly (string | null | undefined)[]): string[] {
    return [...new Set(values.map((value) => (value ?? '').trim()).filter(Boolean))];
  }

  private readonly syncRouteEffect = effect(() => {
    const rawCode = this.labRouteCode().toLowerCase();
    const selectedCode = this.labCode();
    const fragment = this.routeFragment()?.toLowerCase() ?? '';
    const tabFromCode = this.tabFromLegacyRoute(rawCode);
    const tabFromFragment = this.tabFromLegacyRoute(fragment);

    if (tabFromCode && this.activeTab() !== tabFromCode) {
      this.activeTab.set(tabFromCode);
      this.filters.set({ ...EMPTY_FILTERS });
    } else if (!tabFromCode && tabFromFragment && this.activeTab() !== tabFromFragment) {
      this.activeTab.set(tabFromFragment);
      this.filters.set({ ...EMPTY_FILTERS });
    } else if (!fragment && !tabFromCode && this.activeTab() !== 'publications') {
      this.activeTab.set('publications');
      this.filters.set({ ...EMPTY_FILTERS });
    }

    if (!selectedCode) return;

    const isLegacySlug = Boolean(tabFromCode);
    const isKnownLab = this.labs().some((lab) => this.labIdentifier(lab).toLowerCase() === rawCode);
    const shouldRedirect = rawCode.length === 0 || isLegacySlug || !isKnownLab;

    if (shouldRedirect) {
      const nextFragment = this.activeTab() === 'publications' ? undefined : this.activeTab();
      this.router.navigate(['/production', selectedCode], { fragment: nextFragment, replaceUrl: true });
    }
  });

  /** Tab named by an old or a short address: /production/theses, #evenements, #communications... */
  private tabFromLegacyRoute(code: string): ProductionTab | null {
    switch (code) {
      case 'publications':
      case 'communication':
      case 'communications':
        return 'publications';
      case 'theses':
      case 'thèses':
        return 'theses';
      case 'evenements':
      case 'événements':
      case 'events':
        return 'evenements';
      case 'formations':
        return 'formations';
      default:
        return null;
    }
  }

  private labIdentifier(lab: LabDTO | null | undefined): string {
    return ((lab as { code?: string } | null)?.code ?? lab?.acronym ?? '').trim();
  }

  private findLabByRouteCode(routeCode: string, labs: readonly LabDTO[]): LabDTO | null {
    const normalized = routeCode.trim().toLowerCase();
    if (!normalized) return null;
    return labs.find((lab) => {
      const candidates = [
        this.labIdentifier(lab),
        lab.acronym ?? '',
        lab.titleFr ?? '',
        lab.titleEn ?? ''
      ].map((item) => item.trim().toLowerCase());
      return candidates.includes(normalized);
    }) ?? null;
  }
}
