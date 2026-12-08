import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, distinctUntilChanged, map, of, startWith, Subject, switchMap, tap } from 'rxjs';

import { LabsService } from '../../../../core/services/labs.service';
import { AssociationType, LabDTO, LabSummaryDTO, MemberDTO } from '../../../../core/models/api.models';
import { socialEntries } from '../../../../core/utils/social-links';
import { PageHeroComponent } from '../../../../shared/components/page-hero/page-hero';
import { SectionTitleComponent } from '../../../../shared/components/public/section-title/section-title';
import { EmptyStateComponent } from '../../../../shared/components/public/empty-state/empty-state';
import { TabsComponent, TabItem } from '../../../../shared/components/public/tabs/tabs';
import { FadeContainerComponent } from '../../../../shared/components/public/fade-container/fade-container';
import { EnhancedMemberCardComponent } from '../../../../shared/components/public/enhanced-member-card/enhanced-member-card';
import { SpinnerComponent } from '../../../../shared/components/public/spinner/spinner';
import { MemberProfileDrawerComponent } from '../../../../shared/components/public/member-profile-drawer/member-profile-drawer';
import { FilesService } from '../../../../core/services/files.service';

type LabTab = 'direction' | 'members' | 'equipes' | 'axes';

/** Grades shown on a card: the academic grade, or "Doctorant" / "Administratif". */
function gradeLabel(grade: string | null | undefined): string {
  switch (grade) {
    case 'DOCTORANT': return 'Doctorant';
    case 'ADMINISTRATIF': return 'Administratif';
    case 'OTHER': return '';
    default: return (grade ?? '').trim();
  }
}

interface MemberCardModel {
  name: string;
  grade: string;
  speciality: string;
  email: string;
  role: string;
  avatar: string;
  /** Source member, used to open the profile drawer. */
  member: MemberDTO | null;
}

interface TeamModel {
  name: string;
  responsable: MemberCardModel;
  members: MemberCardModel[];
  axes: string[];
  themes: string[];
}

const AFFILIATION_INSTITUTION = 'National School of Applied Sciences Beni Mellal, Sultan Moulay Slimane University, Beni Mellal, Morocco';

@Component({
  selector: 'app-lab-presentation',
  imports: [
    PageHeroComponent,
    SectionTitleComponent,
    EmptyStateComponent,
    TabsComponent,
    FadeContainerComponent,
    EnhancedMemberCardComponent,
    SpinnerComponent,
    MemberProfileDrawerComponent,
    DatePipe
  ],
  templateUrl: './lab-presentation.html',
  styleUrl: './lab-presentation.css'
})
export class LabPresentation {
  protected readonly memberAvatar = 'images/members/member.png';

  private readonly route = inject(ActivatedRoute);
  private readonly labsService = inject(LabsService);
  private readonly files = inject(FilesService);
  private readonly reloadLab = new Subject<void>();

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly activeTab = signal<LabTab>('direction');
  protected readonly selectedTeamName = signal('');
  protected readonly profileMember = signal<MemberDTO | null>(null);
  protected readonly profileVisible = signal(false);

  protected readonly tabs: readonly TabItem[] = [
    { id: 'direction', label: 'Conseil du laboratoire' },
    { id: 'members', label: 'Membres' },
    { id: 'equipes', label: 'Équipes' },
    { id: 'axes', label: 'Axes' }
  ];

  private readonly fragment = toSignal(this.route.fragment, { initialValue: null });

  protected readonly lab = toSignal(
    combineLatest([
      this.route.paramMap.pipe(map((params) => (params.get('code') ?? '').trim()), distinctUntilChanged()),
      this.reloadLab.pipe(
        startWith(undefined),
        // The light list (names only) is enough to find the lab; its full record is loaded next.
        switchMap(() => this.labsService.findSummaries().pipe(catchError(() => of(null))))
      )
    ]).pipe(
      tap(() => {
        this.loading.set(true);
        this.error.set('');
      }),
      map(([routeCode, labs]) => {
        if (labs === null) {
          this.error.set('Impossible de charger les informations du laboratoire.');
          return null;
        }
        return this.findLabByRouteCode(routeCode, labs);
      }),
      switchMap((lab) => !lab?.acronym ? of<LabDTO | null>(null) : this.labsService.findByAcronym(lab.acronym).pipe(
        catchError((error: unknown) => {
          if (!(error instanceof HttpErrorResponse) || error.status !== 404) {
            this.error.set('Impossible de charger les informations du laboratoire.');
          }
          return of<LabDTO | null>(null);
        })
      )),
      tap(() => {
        this.loading.set(false);
        this.syncTabFromFragment();
      })
    ),
    { initialValue: null }
  );

  protected readonly heroTitle = computed(() => this.lab()?.titleFr || this.lab()?.acronym || 'Laboratoire');
  private readonly heroImageBase = computed(() => this.lab()?.acronym === 'LaRESI' ? 'images/labs/lab2' : 'images/labs/lab1');
  protected readonly heroImage = computed(() => this.heroImageBase() + '.webp');
  protected readonly mobileHeroImage = computed(() => this.heroImageBase() + '-mobile.webp');

  protected retry(): void {
    this.loading.set(true);
    this.error.set('');
    this.reloadLab.next();
  }

  protected readonly permanentMembers = computed(() => this.membersByAssociation('PERMANENT'));
  protected readonly associatedMembers = computed(() => this.membersByAssociation('ASSOCIATED'));
  protected readonly doctorantMembers = computed(() => this.membersByAssociation('DOCTORANT'));
  protected readonly administrativeMembers = computed(() => this.membersByAssociation('ADMINISTRATIF'));

  protected readonly teams = computed<TeamModel[]>(() => (this.lab()?.equipes ?? [])
    .map((team) => ({
      name: (team.name ?? '').trim(),
      responsable: this.toMemberCard(team.responsable, 'Responsable'),
      members: (team.members ?? []).map((member) => this.toMemberCard(member)).filter((member) => !!member.name),
      axes: this.readAxesTitles(team),
      themes: this.readTeamThemes(team)
    }))
    .filter((team) => !!team.name));

  protected readonly hasTeams = computed(() => this.teams().length > 0);
  protected readonly selectedTeam = computed(() => {
    const teamName = this.selectedTeamName();
    const allTeams = this.teams();
    return allTeams.find((team) => team.name === teamName) ?? allTeams[0] ?? null;
  });
  protected readonly directAxes = computed(() => this.readAxesTitles(this.lab()).filter(Boolean));
  protected readonly groupedAxesFromTeams = computed(() => this.teams()
    .filter((team) => team.axes.length > 0)
    .map((team) => ({ team: team.name, axes: team.axes })));
  protected readonly groupedThemesFromTeams = computed(() => this.teams()
    .filter((team) => team.themes.length > 0)
    .map((team) => ({ team: team.name, themes: team.themes })));
  protected readonly thematiques = computed(() => {
    const topLevel = this.readThemesFromLab(this.lab());
    if (topLevel.length > 0) return topLevel;
    return this.groupedThemesFromTeams().flatMap((group) => group.themes);
  });
  protected readonly hasAxes = computed(() => this.directAxes().length > 0 || this.groupedAxesFromTeams().length > 0);
  protected readonly hasThemes = computed(() => this.thematiques().length > 0 || this.groupedThemesFromTeams().length > 0);

  /** Accreditation period of the lab, e.g. "2023 – 2027". */
  protected readonly accreditation = computed(() => {
    const start = this.lab()?.accreditationStart;
    const end = this.lab()?.accreditationEnd;
    if (!start && !end) return null;
    return { start: start ?? null, end: end ?? null, active: !end || new Date(end) >= new Date() };
  });

  /**
   * Conseil du laboratoire: the director, the deputy, two permanent teacher-researchers elected by
   * their peers and one representative of the doctoral students.
   */
  protected readonly council = computed(() => {
    const lab = this.lab();
    const seats = [
      this.toMemberCard(lab?.directeur, 'Directeur'),
      this.toMemberCard(lab?.directeurAdjoint, 'Directeur adjoint'),
      ...(lab?.conseilEnseignants ?? []).map((member) => this.toMemberCard(member, 'Enseignant-chercheur élu')),
      this.toMemberCard(lab?.representantDoctorants, 'Représentant des doctorants')
    ];
    return seats.filter((member) => !!member.name);
  });

  /**
   * Affiliation line used in publications: the lab's English name (without the acronym in
   * parentheses), then the school, the university and the city.
   */
  protected readonly affiliation = computed(() => {
    const lab = this.lab();
    const name = (lab?.titleEn ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim();
    return name ? `${name}, ${AFFILIATION_INSTITUTION}` : '';
  });

  /** Filled social network links, shown as brand icons under the contact e-mail. */
  protected readonly socialLinks = computed(() => socialEntries(this.lab()?.socialLinks));

  protected readonly hasAbout = computed(() => {
    const entity = this.lab();
    return Boolean(entity?.description || entity?.titleFr || entity?.acronym || entity?.university || entity?.program);
  });

  protected openProfile(member: MemberDTO | null): void {
    if (!member) return;
    this.profileMember.set(member);
    this.profileVisible.set(true);
  }

  protected selectTab(tabId: string): void {
    this.activeTab.set(tabId as LabTab);
  }

  protected selectTeam(teamName: string): void {
    this.selectedTeamName.set(teamName);
  }

  private syncTabFromFragment(): void {
    const fragment = (this.fragment() ?? '').toLowerCase();
    if (fragment === 'axes') {
      this.activeTab.set('axes');
      return;
    }

    if (fragment === 'equipes' || fragment === 'teams') {
      this.activeTab.set('equipes');
      return;
    }

    if (fragment === 'members' || fragment === 'membres') {
      this.activeTab.set('members');
      return;
    }

    this.activeTab.set('direction');
  }

  private readonly syncSelectedTeam = effect(() => {
    const teams = this.teams();
    if (teams.length === 0) {
      this.selectedTeamName.set('');
      return;
    }

    const selected = this.selectedTeamName();
    if (!selected || !teams.some((team) => team.name === selected)) {
      this.selectedTeamName.set(teams[0].name);
    }
  });

  private membersByAssociation(type: AssociationType): MemberCardModel[] {
    return (this.lab()?.members ?? [])
      .filter((member) => member.associationType === type)
      .map((member) => this.toMemberCard(member))
      .filter((member) => !!member.name);
  }

  protected toMemberCard(member: MemberDTO | null | undefined, role = ''): MemberCardModel {
    const full = this.findLabMember(member?.id) ?? member ?? null;
    return {
      name: `${full?.firstName ?? ''} ${full?.lastName ?? ''}`.trim(),
      grade: gradeLabel(full?.grade),
      speciality: (full?.speciality ?? '').trim(),
      email: (full?.email ?? '').trim(),
      role,
      avatar: this.avatarOf(full?.image),
      member: full
    };
  }

  private avatarOf(image: string | null | undefined): string {
    return this.files.imageUrl(image) ?? this.memberAvatar;
  }

  private findLabMember(id: string | null | undefined): MemberDTO | null {
    return id ? (this.lab()?.members ?? []).find((member) => member.id === id) ?? null : null;
  }

  private labIdentifier(lab: LabDTO | LabSummaryDTO | null | undefined): string {
    return ((lab as { code?: string } | null)?.code ?? lab?.acronym ?? '').trim();
  }

  private findLabByRouteCode(routeCode: string, labs: readonly LabSummaryDTO[]): LabSummaryDTO | null {
    const normalized = routeCode.trim().toLowerCase();
    if (!normalized) return null;
    return labs.find((lab) => {
      const candidates = [
        this.labIdentifier(lab),
        lab.acronym ?? '',
        lab.titleFr ?? '',
        lab.titleEn ?? ''
      ].map((value) => value.trim().toLowerCase());
      return candidates.includes(normalized);
    }) ?? null;
  }

  private readAxesTitles(entity: unknown): string[] {
    if (!entity) return [];
    const typed = entity as { axesRecherche?: { title?: string }[]; axes_de_recherche?: { title?: string; name?: string; intitule?: string }[] };
    const raw = typed.axesRecherche ?? typed.axes_de_recherche ?? [];
    return raw
      .map((axe) => (axe?.title ?? (axe as { name?: string }).name ?? (axe as { intitule?: string }).intitule ?? '').trim())
      .filter(Boolean);
  }

  private readThemesFromLab(entity: LabDTO | null): string[] {
    const raw = entity?.thematiquesRecherche ?? [];
    return raw
      .map((item) => (item.name ?? '').trim())
      .filter(Boolean);
  }

  private readTeamThemes(entity: unknown): string[] {
    const typed = entity as {
      thematiques_de_recherche?: { title?: string; name?: string }[];
      domainesRecherche?: { title?: string; name?: string }[];
    };
    const raw = typed.thematiques_de_recherche ?? typed.domainesRecherche ?? [];
    return raw.map((item) => (item.title ?? item.name ?? '').trim()).filter(Boolean);
  }
}
