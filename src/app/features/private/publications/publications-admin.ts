import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { EquipeDTO, PublicationDTO, PublicationStatus } from '../../../core/models/api.models';
import { EquipesService } from '../../../core/services/equipes.service';
import { MembersService } from '../../../core/services/members.service';
import { PublicationsService } from '../../../core/services/publications.service';
import { doiLabel, doiUrl, publicationSupport } from '../../../core/utils/publication-links';
import { AdminCrudPage } from '../shared/admin-crud-page';
import { matchesSearch, memberName } from '../shared/admin-utils';
import {
  PUBLICATION_STATUS_LABELS,
  PUBLICATION_STATUS_SEVERITY,
  PUBLICATION_TYPE_LABELS,
  PUBLICATION_TYPE_OPTIONS
} from '../shared/labels';
import { AdminPageHeaderComponent } from '../shared/page-header';
import { PublicationDuplicatesComponent } from '../shared/publication-duplicates';

interface MemberAuthor {
  id: string;
  label: string;
  lab?: string;
  email?: string;
}

type Author = string | MemberAuthor;

function authorName(author: Author | null): string {
  return (typeof author === 'string' ? author : author?.label ?? '').trim();
}

function doiKey(value?: string | null): string {
  return (value ?? '').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '').trim().toLowerCase();
}

function reversedPages(from?: string, to?: string): boolean {
  const start = /^([a-z]*)([0-9]+)$/i.exec(from?.trim() ?? '');
  const end = /^([a-z]*)([0-9]+)$/i.exec(to?.trim() ?? '');
  return !!start && !!end && start[1].toLowerCase() === end[1].toLowerCase() && BigInt(start[2]) > BigInt(end[2]);
}

/** Same rules as the backend: an article needs its journal, a chapter / conference paper its book or conference. */
function requiredByType(group: AbstractControl): ValidationErrors | null {
  const { type, journal, containerTitle } = group.value as { type?: string; journal?: string; containerTitle?: string };
  if (type === 'ARTICLE' && !journal?.trim()) return { journalRequired: true };
  if (type === 'CHAPTER_CONFERENCE' && !containerTitle?.trim()) return { containerRequired: true };
  const { pageStart, pageEnd, pageCount } = group.value;
  if (type !== 'BOOK' && reversedPages(pageStart, pageEnd)) return { pageOrder: true };
  if (type === 'BOOK' && pageCount != null && (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 100000)) {
    return { pageCount: true };
  }
  return null;
}

const STATUS_FILTER_OPTIONS = [
  { value: 'PENDING', label: PUBLICATION_STATUS_LABELS.PENDING },
  { value: 'VALIDATED', label: PUBLICATION_STATUS_LABELS.VALIDATED },
  { value: 'REJECTED', label: PUBLICATION_STATUS_LABELS.REJECTED }
];

@Component({
  selector: 'app-publications-admin',
  imports: [
    FormsModule, ReactiveFormsModule, AutoCompleteModule, ButtonModule, DialogModule, InputNumberModule, InputTextModule, SelectModule, TableModule, TagModule,
    TextareaModule, TooltipModule, AdminPageHeaderComponent, PublicationDuplicatesComponent
  ],
  styles: [`
    .author-row { display: flex; gap: .5rem; align-items: center; }
    .author-row p-autocomplete { flex: 1; min-width: 0; }
    .author-row small { color: var(--p-primary-color); }
    .author-fields { display: grid; gap: .5rem; min-width: 0; }
  `],
  template: `
    <app-admin-page-header title="Publications"
      subtitle="Articles, livres, chapitres et conférences. Seules les publications validées apparaissent sur la page publique Productions."
      addLabel="Nouvelle publication" [search]="search()" (searchChange)="search.set($event)" (add)="openCreate()">
      <p-select [options]="statusOptions" optionLabel="label" optionValue="value" [showClear]="true" placeholder="Tous les statuts"
                [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)" />
    </app-admin-page-header>

    <section class="admin-panel admin-panel--flush">
      <p-table [value]="visible()" [loading]="loading()" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50]"
               sortField="publicationYear" [sortOrder]="-1" dataKey="id">
        <ng-template #header>
          <tr>
            <th pSortableColumn="title">Titre <p-sortIcon field="title" /></th>
            <th pSortableColumn="type">Type <p-sortIcon field="type" /></th>
            <th pSortableColumn="publicationYear">Année <p-sortIcon field="publicationYear" /></th>
            <th>Support</th>
            <th>DOI</th>
            <th pSortableColumn="labAcronym">Labo <p-sortIcon field="labAcronym" /></th>
            <th pSortableColumn="status">Statut <p-sortIcon field="status" /></th>
            <th style="width: 7rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-publication>
          <tr>
            <td class="admin-cell-wrap">
              <strong>{{ publication.title }}</strong>
              <div class="admin-muted">{{ (publication.authors || []).join(', ') }}</div>
            </td>
            <td><p-tag [value]="typeLabels[publication.type] || publication.type" [severity]="publication.type === 'ARTICLE' ? 'info' : publication.type === 'BOOK' ? 'success' : 'warn'" /></td>
            <td>{{ publication.publicationYear || '—' }}</td>
            <td class="admin-cell-wrap">{{ support(publication) || '—' }}</td>
            <td class="admin-cell-wrap publication-sources">
              @if (doiUrl(publication.doi); as doiHref) {
                <a [href]="doiHref" target="_blank" rel="noopener noreferrer" [pTooltip]="publication.doi">
                  <i class="pi pi-external-link"></i> {{ doiLabel(publication.doi) ? 'DOI' : 'Source' }}
                </a>
              }
              @if (!doiUrl(publication.doi)) {
                <span class="admin-muted">—</span>
              }
            </td>
            <td>{{ publication.labAcronym }}</td>
            <td>
              <p-tag [value]="statusLabel(publication.status)" [severity]="statusSeverity(publication.status)"
                     [pTooltip]="statusDetails(publication)" tooltipPosition="left" />
            </td>
            <td class="admin-actions">
              @if (scope.canEditPublication(publication)) {
                <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" pTooltip="Modifier" ariaLabel="Modifier la publication" [disabled]="!members()" (onClick)="openEdit(publication)" />
              }
              @if (scope.canDeletePublication(publication)) {
                <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" pTooltip="Supprimer" ariaLabel="Supprimer la publication" (onClick)="remove(publication)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr><td colspan="8" class="admin-empty">Aucune publication.</td></tr>
        </ng-template>
      </p-table>
    </section>

    <p-dialog [header]="editingId() ? 'Modifier la publication' : 'Nouvelle publication'" [visible]="dialogVisible()" (visibleChange)="dialogVisible.set($event)"
              [modal]="true" [style]="{ width: '48rem' }" [breakpoints]="{ '768px': '95vw' }" [draggable]="false">
      <form class="admin-form" [formGroup]="form" (ngSubmit)="save()" id="publication-form">
        @if (current?.status === 'REJECTED' && current?.reviewComment) {
          <div class="admin-alert">
            <strong>Rejetée par {{ current?.validatedBy || 'un relecteur' }} :</strong> {{ current?.reviewComment }}
            <div>Corrigez la publication puis enregistrez-la pour la soumettre à nouveau.</div>
          </div>
        }
        @if (needsReview()) {
          <p class="admin-info"><i class="pi pi-info-circle"></i>
            Cette publication sera soumise à la validation du directeur du laboratoire ou du chef d'équipe avant d'apparaître sur le site.
          </p>
        }

        <div class="admin-form__grid">
          <label class="admin-field"><span>Type *</span>
            <p-select formControlName="type" [options]="typeOptions" optionLabel="label" optionValue="value" appendTo="body" />
          </label>
          <span></span>
        </div>
        <label class="admin-field"><span>{{ formType() === 'CHAPTER_CONFERENCE' ? 'Titre du chapitre / de la communication *' : 'Titre *' }}</span>
          <textarea pTextarea formControlName="title" maxlength="2000" rows="2"></textarea>
        </label>
        <div class="admin-form__grid">
          <label class="admin-field"><span>Année *</span>
            <p-inputnumber formControlName="publicationYear" [useGrouping]="false" [min]="1900" [max]="2100" />
          </label>
          <label class="admin-field"><span>Laboratoire *</span>
            <p-select formControlName="labAcronym" [options]="scope.writableLabOptions()" optionLabel="value" optionValue="value" appendTo="body" />
          </label>
          <label class="admin-field"><span>Équipe {{ teamRequired() ? '*' : '' }}</span>
            <p-select formControlName="equipeId" [options]="teamOptions()" optionLabel="label" optionValue="value" [showClear]="!teamRequired()"
                      placeholder="Aucune" appendTo="body" />
          </label>
          @switch (formType()) {
            @case ('ARTICLE') {
              <label class="admin-field admin-field--wide"><span>Revue *</span><input pInputText formControlName="journal" maxlength="255" /></label>
              <label class="admin-field"><span>Volume</span><input pInputText formControlName="volume" maxlength="50" /></label>
              <label class="admin-field"><span>Numéro</span><input pInputText formControlName="issue" maxlength="50" /></label>
            }
            @case ('BOOK') {
              <label class="admin-field admin-field--wide"><span>Éditeur</span><input pInputText formControlName="publisher" maxlength="255" /></label>
              <label class="admin-field"><span>Nombre de pages</span>
                <p-inputnumber formControlName="pageCount" [useGrouping]="false" [min]="1" [max]="100000" />
              </label>
              <label class="admin-field"><span>ISBN</span><input pInputText formControlName="isbn" maxlength="30" placeholder="978-..." /></label>
            }
            @case ('CHAPTER_CONFERENCE') {
              <label class="admin-field admin-field--wide"><span>Titre du livre / de la conférence *</span><input pInputText formControlName="containerTitle" maxlength="1000" /></label>
            }
          }
          @if (formType() !== 'BOOK') {
            <label class="admin-field"><span>Page de début</span><input pInputText formControlName="pageStart" maxlength="20" /></label>
            <label class="admin-field"><span>Page de fin</span><input pInputText formControlName="pageEnd" maxlength="20" /></label>
          }
          <label class="admin-field admin-field--wide"><span>DOI</span><input pInputText formControlName="doi" maxlength="255" placeholder="10.xxxx/..." /></label>
        </div>
        @if (form.controls.publicationYear.invalid && form.controls.publicationYear.touched) {
          <small class="admin-error">Indiquez une année entre 1900 et 2100.</small>
        }
        @if (form.hasError('teamMismatch')) {
          <small class="admin-error">Sélectionnez une équipe du laboratoire choisi.</small>
        }
        @if (form.hasError('pageOrder')) {
          <small class="admin-error">La page de fin doit être supérieure ou égale à la page de début.</small>
        }
        @if (form.hasError('pageCount')) {
          <small class="admin-error">Indiquez un nombre de pages entre 1 et 100 000.</small>
        }
        @if (form.controls.doi.invalid && form.controls.doi.dirty) {
          <small class="admin-error">DOI invalide. Exemple : 10.1234/article.</small>
        } @else if (duplicateDoi()) {
          <small class="admin-error">Ce DOI est déjà enregistré.</small>
        }
        @if (form.hasError('journalRequired') && (form.touched || form.dirty)) {
          <small class="admin-error">Indiquez la revue de l'article.</small>
        }
        @if (form.hasError('containerRequired') && (form.touched || form.dirty)) {
          <small class="admin-error">Indiquez le titre du livre ou de la conférence.</small>
        }
        <section class="author-fields" formArrayName="authors" aria-label="Auteurs">
          <strong>Auteurs *</strong>
          <small>Sélectionnez au moins un membre du laboratoire dans la liste. Pour un auteur externe, saisissez son nom librement.</small>
          @for (author of authors.controls; track author; let i = $index) {
            <div class="author-row">
              <p-autocomplete #picker [formControl]="author" [ariaLabel]="'Auteur ' + (i + 1)" [placeholder]="'Auteur ' + (i + 1)"
                              (completeMethod)="picker.suggestions = suggestAuthors($event.query)" [delay]="0"
                              [dropdownAriaLabel]="'Choisir le membre ' + (i + 1)"
                              [dropdown]="true" [fluid]="true" [maxlength]="255" appendTo="body" optionLabel="label"
                              [showEmptyMessage]="false">
                <ng-template #item let-member>
                  <div>{{ member.label }} · {{ member.lab }}<br /><small>{{ member.email }}</small></div>
                </ng-template>
              </p-autocomplete>
              @if (memberLab(author.value); as lab) { <small>{{ lab }}</small> }
              @if (authors.length > 1) {
                <p-button type="button" icon="pi pi-times" [text]="true" severity="danger"
                          [ariaLabel]="'Supprimer l’auteur ' + (i + 1)" (onClick)="authors.removeAt(i)" />
              }
            </div>
            @if (author.invalid && author.touched) {
              <small class="admin-error">Indiquez un nom d’auteur de 1 à 255 caractères.</small>
            }
          }
          @if (memberLoadFailed()) {
            <small class="admin-error">Liste des membres indisponible. Rechargez la page.</small>
          } @else if (form.hasError('affiliation') && authors.valid && authors.length) {
            <small class="admin-error">Sélectionnez un auteur du laboratoire {{ form.controls.labAcronym.value }} dans la liste.</small>
          }
          <div><p-button type="button" label="Ajouter un auteur" ariaLabel="Ajouter un auteur" icon="pi pi-plus" [text]="true" (onClick)="addAuthor()" /></div>
        </section>

        <app-publication-duplicates [matches]="duplicates()" />
      </form>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
        <p-button [label]="needsReview() ? 'Soumettre' : 'Enregistrer'" [ariaLabel]="needsReview() ? 'Soumettre' : 'Enregistrer'" icon="pi pi-check" (onClick)="save()" [loading]="saving()"
                  [disabled]="form.invalid || duplicateDoi()" />
      </ng-template>
    </p-dialog>
  `
})
export class PublicationsAdmin extends AdminCrudPage<PublicationDTO> {
  private readonly publicationsService = inject(PublicationsService);
  protected readonly memberLoadFailed = signal(false);
  protected readonly members = toSignal(inject(MembersService).findAll().pipe(
    map((members) => members.flatMap((m) => m.id ? [{ id: m.id, label: memberName(m), lab: m.labAcronym, email: m.email }] : [])),
    catchError(() => {
      this.memberLoadFailed.set(true);
      return of<MemberAuthor[]>([]);
    })
  ));

  private readonly equipesService = inject(EquipesService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly typeOptions = PUBLICATION_TYPE_OPTIONS;
  protected readonly typeLabels: Record<string, string> = PUBLICATION_TYPE_LABELS;
  protected readonly doiUrl = doiUrl;
  protected readonly doiLabel = doiLabel;
  protected readonly support = publicationSupport;
  protected readonly statusOptions = STATUS_FILTER_OPTIONS;
  protected readonly statusFilter = signal<PublicationStatus | null>(null);
  protected readonly duplicates = signal<PublicationDTO[]>([]);

  private readonly equipes = toSignal(this.equipesService.findAll().pipe(catchError(() => of<EquipeDTO[]>([]))), { initialValue: [] });
  private readonly formLab = signal<string | null>(null);
  private readonly formTeam = signal<string | null>(null);
  protected current: PublicationDTO | null = null;

  protected readonly visible = computed(() => {
    const status = this.statusFilter();
    return status ? this.filtered().filter((publication) => (publication.status ?? 'VALIDATED') === status) : this.filtered();
  });

  /** A team leader who is not lab director publishes for one of his teams. */
  protected readonly teamRequired = computed(() => !this.auth.isSuperAdmin() && !this.auth.isLabDirector()
    && this.auth.isTeamLeader());

  /** Same rule as the backend: records of a lab director / leader of the team are validated directly. */
  protected readonly needsReview = computed(() => {
    const lab = this.formLab();
    if (this.auth.isSuperAdmin()) return false;
    if (this.auth.isLabDirector() && this.auth.labAcronym() === lab) return false;
    const team = this.formTeam();
    return !(this.auth.isTeamLeader() && !!team && (this.auth.currentUser()?.ledEquipeIds ?? []).includes(team));
  });

  protected readonly teamOptions = computed(() => {
    const lab = this.formLab();
    const led = this.auth.currentUser()?.ledEquipeIds ?? [];
    return this.equipes()
      .filter((team) => team.labAcronym === lab)
      .filter((team) => !this.teamRequired() || led.includes(team.id ?? ''))
      .map((team) => ({ value: team.id as string, label: team.name ?? '' }));
  });

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(2000)]],
    type: ['ARTICLE', Validators.required],
    publicationYear: [new Date().getFullYear() as number | null, [Validators.required, Validators.min(1900), Validators.max(2100), Validators.pattern(/^\d{4}$/)]],
    labAcronym: ['', Validators.required],
    equipeId: [null as string | null],
    journal: [''],
    issue: [''],
    volume: [''],
    publisher: [''],
    pageCount: [null as number | null],
    isbn: [''],
    containerTitle: [''],
    pageStart: [''],
    pageEnd: [''],
    doi: ['', [(control: AbstractControl) => {
      const value = control.value?.trim();
      if (!value || /^10\.\d{4,9}\/\S+$/.test(doiKey(value))) return null;
      if (value === this.current?.doi && /^https?:\/\/\S+$/i.test(value)) return null;
      return { doi: true };
    }]],
    authors: this.fb.array<Author>([])
  }, { validators: [requiredByType, (group: AbstractControl) => {
    const { labAcronym, equipeId, authors } = group.value;
    if (this.teamRequired() && !equipeId) return { teamRequired: true };
    if (equipeId && !this.teamOptions().some((team) => team.value === equipeId)) return { teamMismatch: true };
    return labAcronym && authors.some((author: Author) => this.memberLab(author) === labAcronym)
      ? null : { affiliation: true };
  }] });

  protected readonly authors = this.form.controls.authors;
  private readonly doiValue = toSignal(this.form.controls.doi.valueChanges);
  protected readonly duplicateDoi = computed(() => {
    const key = doiKey(this.doiValue());
    return !!key && this.duplicates().some((item) => item.id !== this.editingId() && doiKey(item.doi) === key);
  });

  protected readonly formType = toSignal(this.form.controls.type.valueChanges, { initialValue: 'ARTICLE' });

  constructor() {
    super();
    this.form.controls.labAcronym.valueChanges.pipe(takeUntilDestroyed()).subscribe((lab) => {
      this.formLab.set(lab || null);
      const team = this.form.controls.equipeId.value;
      if (team && !this.teamOptions().some((option) => option.value === team)) {
        this.form.controls.equipeId.setValue(null);
      }
    });
    this.form.controls.equipeId.valueChanges.pipe(takeUntilDestroyed()).subscribe((team) => this.formTeam.set(team || null));
    this.watchDuplicates();
  }

  protected memberLab(author: Author | null): string | undefined {
    return typeof author === 'string' ? undefined : author?.lab;
  }

  protected suggestAuthors(query: string): MemberAuthor[] {
    const lab = this.formLab();
    return (this.members() ?? [])
      .filter((m) => matchesSearch(query, m.label, m.lab, m.email))
      .sort((a, b) => Number(b.lab === lab) - Number(a.lab === lab) || a.label.localeCompare(b.label));
  }

  protected addAuthor(author: Author = ''): void {
    this.authors.push(this.fb.nonNullable.control<Author>(author, (control) => {
      const name = authorName(control.value);
      return name && name.length <= 255 ? null : { author: true };
    }));
  }

  protected fetch(lab: string | null) {
    return this.publicationsService.findForManagement().pipe(
      map((items) => (this.auth.isSuperAdmin() && lab ? items.filter((publication) => publication.labAcronym === lab) : items))
    );
  }

  protected matches(publication: PublicationDTO, term: string): boolean {
    return matchesSearch(term, publication.title, publication.journal, publication.publisher, publication.containerTitle, publication.publicationYear,
      publication.labAcronym, publication.doi, publication.createdByName, ...(publication.authors ?? []));
  }

  protected statusLabel(status?: PublicationStatus): string {
    return PUBLICATION_STATUS_LABELS[status ?? 'VALIDATED'];
  }

  protected statusSeverity(status?: PublicationStatus) {
    return PUBLICATION_STATUS_SEVERITY[status ?? 'VALIDATED'];
  }

  protected statusDetails(publication: PublicationDTO): string {
    const parts: string[] = [];
    if (publication.createdByName) parts.push(`Saisie par ${publication.createdByName}`);
    if (publication.status === 'PENDING') parts.push('En attente de validation');
    if (publication.validatedBy) {
      const verb = publication.status === 'REJECTED' ? 'Rejetée' : 'Validée';
      parts.push(`${verb} par ${publication.validatedBy}${publication.validatedAt ? ' le ' + new Date(publication.validatedAt).toLocaleDateString('fr-FR') : ''}`);
    }
    if (publication.reviewComment) parts.push(`« ${publication.reviewComment} »`);
    return parts.join('\n');
  }

  protected openCreate(): void {
    this.current = null;
    this.editingId.set(null);
    this.duplicates.set([]);
    const lab = this.scope.defaultLab() ?? '';
    this.formLab.set(lab);
    this.formTeam.set(null);
    this.authors.clear();
    this.addAuthor();
    this.form.reset({ type: 'ARTICLE', publicationYear: new Date().getFullYear(), labAcronym: lab, equipeId: null, pageCount: null });
    if (this.teamRequired() && this.teamOptions().length > 0) {
      this.form.controls.equipeId.setValue(this.teamOptions()[0].value);
    }
    this.dialogVisible.set(true);
  }

  protected openEdit(publication: PublicationDTO): void {
    this.current = publication;
    this.editingId.set(publication.id ?? null);
    this.duplicates.set([]);
    this.formLab.set(publication.labAcronym ?? null);
    this.formTeam.set(publication.equipeId ?? null);
    this.authors.clear();
    for (const [index, name] of (publication.authors ?? []).entries()) {
      const memberId = publication.authorMemberIds?.[index];
      this.addAuthor(this.members()?.find((member) => member.id === memberId) ?? name);
    }
    if (!this.authors.length) this.addAuthor();
    this.form.reset({
      title: publication.title ?? '',
      type: publication.type ?? 'ARTICLE',
      publicationYear: publication.publicationYear ?? null,
      labAcronym: publication.labAcronym ?? '',
      equipeId: publication.equipeId ?? null,
      journal: publication.journal ?? '',
      issue: publication.issue ?? '',
      volume: publication.volume ?? '',
      publisher: publication.publisher ?? '',
      pageCount: publication.pageCount ?? null,
      isbn: publication.isbn ?? '',
      containerTitle: publication.containerTitle ?? '',
      pageStart: publication.pageStart ?? '',
      pageEnd: publication.pageEnd ?? '',
      doi: publication.doi ?? '',
      authors: this.authors.getRawValue()
    });
    this.dialogVisible.set(true);
  }

  protected save(): void {
    if (this.saving()) return;
    if (this.form.invalid || this.duplicateDoi()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const payload: PublicationDTO = {
      id: this.current?.id,
      title: value.title?.trim(),
      type: value.type as PublicationDTO['type'],
      publicationYear: value.publicationYear ?? undefined,
      labAcronym: value.labAcronym ?? undefined,
      equipeId: value.equipeId || null,
      journal: value.journal?.trim() || undefined,
      issue: value.issue?.trim() || undefined,
      volume: value.volume?.trim() || undefined,
      publisher: value.publisher?.trim() || undefined,
      pageCount: value.pageCount ?? null,
      isbn: value.isbn?.trim() || undefined,
      containerTitle: value.containerTitle?.trim() || undefined,
      pageStart: value.pageStart?.trim() || undefined,
      pageEnd: value.pageEnd?.trim() || undefined,
      doi: value.doi?.trim() || undefined,
      authors: value.authors.map(authorName),
      authorMemberIds: value.authors.map((author) => typeof author === 'string' ? null : author?.id ?? null)
    };
    const id = this.editingId();
    const message = this.needsReview() ? 'Publication soumise à validation' : id ? 'Publication mise à jour' : 'Publication ajoutée';
    this.persist(id ? this.publicationsService.update(id, payload) : this.publicationsService.create(payload), message);
  }

  protected remove(publication: PublicationDTO): void {
    this.askDelete(publication.title ?? 'cette publication', () => this.publicationsService.delete(publication.id as string));
  }

  /** Looks for the same DOI, or the same title and year, while the form is filled in. */
  private watchDuplicates(): void {
    this.form.valueChanges.pipe(
      map((value) => ({
        doi: value.doi?.trim() || undefined,
        title: (value.title?.trim().length ?? 0) >= 10 ? value.title?.trim() : undefined,
        year: value.publicationYear ?? null,
        excludeId: this.editingId()
      })),
      debounceTime(500),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      switchMap((query) => (query.doi || (query.title && query.year)
        ? this.publicationsService.findDuplicates(query).pipe(catchError(() => of<PublicationDTO[]>([])))
        : of<PublicationDTO[]>([]))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((matches) => this.duplicates.set(this.dialogVisible() ? matches : []));
  }
}
