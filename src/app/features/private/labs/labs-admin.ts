import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, map, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { LabDTO, MemberDTO, SocialLinksDTO, ThematiqueRechercheDTO } from '../../../core/models/api.models';
import { SOCIAL_PLATFORMS, SOCIAL_URL_PATTERN } from '../../../core/utils/social-links';
import { LabsService } from '../../../core/services/labs.service';
import { MembersService } from '../../../core/services/members.service';
import { ThematiquesService } from '../../../core/services/thematiques.service';
import { AdminCrudPage } from '../shared/admin-crud-page';
import { eligibleLeader, matchesSearch, memberName, parseIsoDate, toIsoDate } from '../shared/admin-utils';
import { AdminPageHeaderComponent } from '../shared/page-header';

@Component({
  selector: 'app-labs-admin',
  imports: [
    ReactiveFormsModule, DatePipe, ButtonModule, DatePickerModule, DialogModule, InputTextModule, MultiSelectModule, SelectModule,
    TableModule, TextareaModule, TooltipModule, AdminPageHeaderComponent
  ],
  template: `
    <app-admin-page-header title="Laboratoires" subtitle="Identité, description, accréditation, conseil du laboratoire et thématiques."
      [addLabel]="auth.isSuperAdmin() ? 'Nouveau laboratoire' : ''" [showLabFilter]="false"
      [search]="search()" (searchChange)="search.set($event)" (add)="openCreate()" />

    <section class="admin-panel admin-panel--flush">
      <p-table [value]="filtered()" [loading]="loading()" dataKey="id" sortField="acronym" [sortOrder]="1">
        <ng-template #header>
          <tr>
            <th pSortableColumn="acronym">Sigle <p-sortIcon field="acronym" /></th>
            <th>Intitulé</th>
            <th>Directeur</th>
            <th>Accréditation</th>
            <th>Membres</th>
            <th style="width: 7rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-lab>
          <tr>
            <td><strong>{{ lab.acronym }}</strong></td>
            <td class="admin-cell-wrap">{{ lab.titleFr }}<div class="admin-muted">{{ lab.titleEn }}</div></td>
            <td>{{ name(lab.directeur) || '—' }}</td>
            <td>
              @if (lab.accreditationStart || lab.accreditationEnd) {
                {{ lab.accreditationStart | date: 'yyyy' }} – {{ lab.accreditationEnd | date: 'yyyy' }}
              } @else { — }
            </td>
            <td>{{ (lab.members || []).length }}</td>
            <td class="admin-actions">
              @if (scope.canManageLab(lab.acronym)) {
                <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" pTooltip="Modifier" ariaLabel="Modifier le laboratoire" (onClick)="openEdit(lab)" />
              }
              @if (auth.isSuperAdmin()) {
                <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" pTooltip="Supprimer (laboratoire vide uniquement)" ariaLabel="Supprimer le laboratoire" (onClick)="remove(lab)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr><td colspan="6" class="admin-empty">Aucun laboratoire.</td></tr>
        </ng-template>
      </p-table>
    </section>

    <p-dialog [header]="editingId() ? 'Modifier le laboratoire' : 'Nouveau laboratoire'" [visible]="dialogVisible()" (visibleChange)="dialogVisible.set($event)"
              [modal]="true" [style]="{ width: '56rem' }" [breakpoints]="{ '900px': '95vw' }" [draggable]="false" [maximizable]="true">
      <form class="admin-form" [formGroup]="form" (ngSubmit)="save()" id="lab-form">
        <h3 class="admin-form__section">Identité</h3>
        <div class="admin-form__grid">
          <label class="admin-field"><span>Sigle *</span><input pInputText formControlName="acronym" /></label>
          <label class="admin-field"><span>Université</span><input pInputText formControlName="university" /></label>
          <label class="admin-field admin-field--wide"><span>Intitulé (français) *</span><input pInputText formControlName="titleFr" /></label>
          <label class="admin-field admin-field--wide"><span>Intitulé (anglais) *</span><input pInputText formControlName="titleEn" /></label>
          <label class="admin-field admin-field--wide"><span>Nom court <small>(menu du site, 40 caractères conseillés)</small></span>
            <input pInputText formControlName="shortTitle" maxlength="60" placeholder="Ex. : Ingénierie et Innovation" />
          </label>
          <label class="admin-field"><span>Établissement</span><input pInputText formControlName="establishment" /></label>
          <label class="admin-field"><span>Programme</span><input pInputText formControlName="program" /></label>
          <label class="admin-field"><span>E-mail</span><input pInputText type="email" formControlName="email" /></label>
          <label class="admin-field admin-field--wide"><span>Description <small>(section « À propos » de la page publique)</small></span>
            <textarea pTextarea formControlName="description" rows="5" maxlength="4000"></textarea>
          </label>
        </div>

        <h3 class="admin-form__section">Réseaux sociaux <small>(icônes affichées sur la page publique du labo)</small></h3>
        <div class="admin-form__grid" formGroupName="socialLinks">
          @for (platform of socialPlatforms; track platform.key) {
            <label class="admin-field"><span>{{ platform.label }}</span>
              <input pInputText type="url" [formControlName]="platform.key" [placeholder]="platform.placeholder" maxlength="500" />
              @if (form.controls.socialLinks.get(platform.key)?.invalid) {
                <small class="admin-error">Adresse complète attendue, commençant par https://</small>
              }
            </label>
          }
        </div>

        <h3 class="admin-form__section">Accréditation</h3>
        <div class="admin-form__grid">
          <label class="admin-field"><span>Début</span>
            <p-datepicker formControlName="accreditationStart" dateFormat="dd/mm/yy" [showIcon]="true" [showButtonBar]="true" appendTo="body" />
          </label>
          <label class="admin-field"><span>Fin</span>
            <p-datepicker formControlName="accreditationEnd" dateFormat="dd/mm/yy" [showIcon]="true" [showButtonBar]="true" appendTo="body" />
          </label>
        </div>

        @if (editingId()) {
          <h3 class="admin-form__section">Conseil du laboratoire</h3>
          <div class="admin-form__grid">
            <label class="admin-field"><span>Directeur @if (!auth.isSuperAdmin()) { <small>(nommé par le super-administrateur)</small> }</span>
              <p-select formControlName="directeurId" [options]="memberOptions()" optionLabel="label" optionValue="value" [filter]="true" [showClear]="true" placeholder="—" appendTo="body" />
            </label>
            <label class="admin-field"><span>Directeur adjoint @if (!auth.isSuperAdmin()) { <small>(nommé par le super-administrateur)</small> }</span>
              <p-select formControlName="directeurAdjointId" [options]="memberOptions()" optionLabel="label" optionValue="value" [filter]="true" [showClear]="true" placeholder="—" appendTo="body" />
            </label>
            <label class="admin-field admin-field--wide"><span>Enseignants-chercheurs élus <small>(2 membres permanents, élus par leurs pairs)</small></span>
              <p-multiselect formControlName="conseilEnseignantIds" [options]="electedOptions()" optionLabel="label" optionValue="value"
                             [filter]="true" [selectionLimit]="2" display="chip" placeholder="Choisir 2 membres permanents" appendTo="body" styleClass="w-full" />
            </label>
            <label class="admin-field admin-field--wide"><span>Représentant des doctorants <small>(élu par ses pairs)</small></span>
              <p-select formControlName="representantDoctorantsId" [options]="doctorantOptions()" optionLabel="label" optionValue="value"
                        [filter]="true" [showClear]="true" placeholder="—" appendTo="body" />
            </label>
          </div>
        } @else {
          <p class="admin-muted">Le conseil du laboratoire se renseigne après la création, une fois les membres ajoutés.</p>
        }

        <h3 class="admin-form__section">Thématiques de recherche</h3>
        <p-multiselect formControlName="thematiqueIds" [options]="thematiqueOptions()" optionLabel="label" optionValue="value" [filter]="true"
                       display="chip" [maxSelectedLabels]="100" selectedItemsLabel="{0} éléments" placeholder="Sélectionner des thématiques" appendTo="body" styleClass="w-full" />
        <div class="admin-inline">
          <input pInputText #newTheme placeholder="Nouvelle thématique" (keydown.enter)="$event.preventDefault(); addTheme(newTheme)" />
          <p-button type="button" icon="pi pi-plus" label="Ajouter" ariaLabel="Ajouter" [outlined]="true" (onClick)="addTheme(newTheme)" />
        </div>
      </form>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
        <p-button label="Enregistrer" ariaLabel="Enregistrer" icon="pi pi-check" (onClick)="save()" [loading]="saving()" [disabled]="form.invalid" />
      </ng-template>
    </p-dialog>
  `
})
export class LabsAdmin extends AdminCrudPage<LabDTO> {
  private readonly labsService = inject(LabsService);
  private readonly membersService = inject(MembersService);
  private readonly thematiquesService = inject(ThematiquesService);
  private readonly fb = inject(FormBuilder);

  protected readonly name = memberName;
  private current: LabDTO | null = null;
  private readonly labMembers = signal<MemberDTO[]>([]);
  private readonly extraThemes = signal<ThematiqueRechercheDTO[]>([]);
  private readonly catalogue = toSignal(this.thematiquesService.findAll().pipe(catchError(() => of<ThematiqueRechercheDTO[]>([]))), { initialValue: [] });

  protected readonly memberOptions = computed(() => this.toOptions(this.labMembers().filter(eligibleLeader)));
  /** Elected council seats: permanent members other than the director and the deputy. */
  protected readonly electedOptions = computed(() => {
    this.leaderChanges();
    const leaders = [this.form.controls.directeurId.value, this.form.controls.directeurAdjointId.value];
    return this.toOptions(this.labMembers().filter((m) => m.associationType === 'PERMANENT' && !leaders.includes(m.id ?? null)));
  });
  protected readonly doctorantOptions = computed(() => this.toOptions(this.labMembers().filter((m) => m.associationType === 'DOCTORANT')));

  /** Catalogue themes plus the ones typed in the form (value = id, or "new:<name>"). */
  protected readonly thematiqueOptions = computed(() => [...this.catalogue(), ...this.extraThemes()]
    .map((theme) => ({ value: theme.id ?? `new:${theme.name}`, label: theme.name ?? '' }))
    .sort((a, b) => a.label.localeCompare(b.label)));

  protected readonly socialPlatforms = SOCIAL_PLATFORMS;

  protected readonly form = this.fb.group({
    acronym: ['', Validators.required],
    titleFr: ['', Validators.required],
    titleEn: ['', Validators.required],
    shortTitle: ['', Validators.maxLength(60)],
    university: [''],
    establishment: [''],
    program: [''],
    email: ['', Validators.email],
    description: ['', Validators.maxLength(4000)],
    socialLinks: this.fb.group({
      facebook: ['', Validators.pattern(SOCIAL_URL_PATTERN)],
      linkedin: ['', Validators.pattern(SOCIAL_URL_PATTERN)],
      x: ['', Validators.pattern(SOCIAL_URL_PATTERN)],
      youtube: ['', Validators.pattern(SOCIAL_URL_PATTERN)],
      instagram: ['', Validators.pattern(SOCIAL_URL_PATTERN)]
    }),
    accreditationStart: [null as Date | null],
    accreditationEnd: [null as Date | null],
    directeurId: [null as string | null],
    directeurAdjointId: [null as string | null],
    conseilEnseignantIds: [[] as string[]],
    representantDoctorantsId: [null as string | null],
    thematiqueIds: [[] as string[]]
  });

  /** Keeps the director / deputy selects and the elected seats in step (computed() reads the form values). */
  private readonly leaderChanges = toSignal(this.form.valueChanges);

  protected fetch() {
    // Directors only see their own lab here; super admins see all of them.
    return this.labsService.findAll().pipe(
      map((labs) => this.auth.isSuperAdmin() ? labs : labs.filter((lab) => this.scope.isOwnLab(lab.acronym)))
    );
  }

  protected matches(lab: LabDTO, term: string): boolean {
    return matchesSearch(term, lab.acronym, lab.titleFr, lab.titleEn, lab.university);
  }

  protected openCreate(): void {
    this.current = null;
    this.editingId.set(null);
    this.labMembers.set([]);
    this.extraThemes.set([]);
    this.form.reset({ thematiqueIds: [], conseilEnseignantIds: [] });
    this.lockDirection();
    this.dialogVisible.set(true);
  }

  protected openEdit(lab: LabDTO): void {
    this.current = lab;
    this.editingId.set(lab.id ?? null);
    this.extraThemes.set([]);
    this.labMembers.set(lab.members ?? []);
    this.membersService.findByLabAcronym(lab.acronym as string).subscribe({ next: (members) => this.labMembers.set(members) });
    this.form.patchValue({
      acronym: lab.acronym ?? '',
      titleFr: lab.titleFr ?? '',
      titleEn: lab.titleEn ?? '',
      shortTitle: lab.shortTitle ?? '',
      university: lab.university ?? '',
      establishment: lab.establishment ?? '',
      program: lab.program ?? '',
      email: lab.email ?? '',
      description: lab.description ?? '',
      socialLinks: {
        facebook: lab.socialLinks?.facebook ?? '',
        linkedin: lab.socialLinks?.linkedin ?? '',
        x: lab.socialLinks?.x ?? '',
        youtube: lab.socialLinks?.youtube ?? '',
        instagram: lab.socialLinks?.instagram ?? ''
      },
      accreditationStart: parseIsoDate(lab.accreditationStart),
      accreditationEnd: parseIsoDate(lab.accreditationEnd),
      directeurId: lab.directeur?.id ?? null,
      directeurAdjointId: lab.directeurAdjoint?.id ?? null,
      conseilEnseignantIds: (lab.conseilEnseignants ?? []).map((m) => m.id as string),
      representantDoctorantsId: lab.representantDoctorants?.id ?? null,
      thematiqueIds: (lab.thematiquesRecherche ?? []).map((theme) => theme.id as string)
    });
    this.lockDirection();
    this.dialogVisible.set(true);
  }

  protected addTheme(input: HTMLInputElement): void {
    const name = input.value.trim();
    input.value = '';
    if (!name) return;
    const existing = this.thematiqueOptions().find((option) => option.label.toLowerCase() === name.toLowerCase());
    const value = existing?.value ?? `new:${name}`;
    if (!existing) {
      this.extraThemes.update((themes) => [...themes, { name }]);
    }
    const selected = this.form.controls.thematiqueIds.value ?? [];
    if (!selected.includes(value)) {
      this.form.controls.thematiqueIds.setValue([...selected, value]);
    }
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const payload: LabDTO = {
      acronym: value.acronym?.trim(),
      titleFr: value.titleFr?.trim(),
      titleEn: value.titleEn?.trim(),
      shortTitle: value.shortTitle?.trim() || undefined,
      university: value.university?.trim() || undefined,
      establishment: value.establishment?.trim() || undefined,
      program: value.program?.trim() || undefined,
      email: value.email?.trim() || undefined,
      description: value.description?.trim() || null,
      socialLinks: this.socialLinksPayload(value.socialLinks),
      accreditationStart: toIsoDate(value.accreditationStart),
      accreditationEnd: toIsoDate(value.accreditationEnd),
      department: this.current?.department,
      tags: this.current?.tags,
      directeur: value.directeurId ? { id: value.directeurId } : null,
      directeurAdjoint: value.directeurAdjointId ? { id: value.directeurAdjointId } : null,
      conseilEnseignants: this.editingId()
        ? (value.conseilEnseignantIds ?? []).filter((id) => id !== value.directeurId && id !== value.directeurAdjointId).map((id) => ({ id }))
        : [],
      representantDoctorants: value.representantDoctorantsId ? { id: value.representantDoctorantsId } : null,
      thematiquesRecherche: (value.thematiqueIds ?? []).map((id) => id.startsWith('new:') ? { name: id.substring(4) } : { id })
    };
    const id = this.editingId();
    this.persist(id ? this.labsService.update(id, payload) : this.labsService.create(payload),
      id ? 'Laboratoire mis à jour' : 'Laboratoire créé');
  }

  /** Lab list changes also refresh the lab selectors used by the other pages. */
  protected override reload(lab: string | null = this.scope.currentLab()): void {
    super.reload(lab);
    this.scope.loadLabs();
  }

  protected remove(lab: LabDTO): void {
    this.askDelete(lab.acronym ?? 'ce laboratoire', () => this.labsService.delete(lab.id as string));
  }

  private toOptions(members: MemberDTO[]) {
    return members
      .map((member) => ({ value: member.id as string, label: memberName(member) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /** Trimmed links; a cleared field is sent as null so the link is removed. */
  private socialLinksPayload(links: Partial<Record<keyof SocialLinksDTO, string | null>>): SocialLinksDTO {
    const clean = (value: string | null | undefined) => value?.trim() || null;
    return {
      facebook: clean(links.facebook),
      linkedin: clean(links.linkedin),
      x: clean(links.x),
      youtube: clean(links.youtube),
      instagram: clean(links.instagram)
    };
  }

  /** Only a super administrator appoints the director and the deputy (the API refuses it otherwise). */
  private lockDirection(): void {
    for (const control of [this.form.controls.directeurId, this.form.controls.directeurAdjointId]) {
      if (this.auth.isSuperAdmin()) control.enable({ emitEvent: false });
      else control.disable({ emitEvent: false });
    }
  }
}
