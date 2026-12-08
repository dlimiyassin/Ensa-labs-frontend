import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { FormationDTO, FormationLevel, FormationType } from '../../../core/models/api.models';
import { FormationsService } from '../../../core/services/formations.service';
import { AdminCrudPage } from '../shared/admin-crud-page';
import { matchesSearch } from '../shared/admin-utils';
import { FORMATION_LEVEL_LABELS, FORMATION_LEVEL_OPTIONS, FORMATION_TYPE_LABELS, FORMATION_TYPE_OPTIONS } from '../shared/labels';
import { AdminPageHeaderComponent } from '../shared/page-header';

@Component({
  selector: 'app-formations-admin',
  imports: [
    ReactiveFormsModule, ButtonModule, DialogModule, InputTextModule, SelectModule, TableModule, TagModule, TextareaModule,
    TooltipModule, AdminPageHeaderComponent
  ],
  template: `
    <app-admin-page-header title="Formations" subtitle="Formations continues, formations initiales et ateliers proposés par les laboratoires."
      addLabel="Nouvelle formation" [search]="search()" (searchChange)="search.set($event)" (add)="openCreate()" />

    <section class="admin-panel admin-panel--flush">
      <p-table [value]="filtered()" [loading]="loading()" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50]"
               sortField="title" [sortOrder]="1" dataKey="id">
        <ng-template #header>
          <tr>
            <th pSortableColumn="title">Intitulé <p-sortIcon field="title" /></th>
            <th pSortableColumn="type">Type <p-sortIcon field="type" /></th>
            <th pSortableColumn="level">Niveau <p-sortIcon field="level" /></th>
            <th>Spécialité</th>
            <th>Durée</th>
            <th pSortableColumn="labAcronym">Labo <p-sortIcon field="labAcronym" /></th>
            <th style="width: 7rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-formation>
          <tr>
            <td class="admin-cell-wrap"><strong>{{ formation.title }}</strong></td>
            <td><p-tag [value]="typeLabels[formation.type] || formation.type" severity="info" /></td>
            <td>{{ formation.level ? levelLabels[formation.level] : '—' }}</td>
            <td class="admin-cell-wrap">{{ formation.speciality || '—' }}</td>
            <td>{{ formation.duration || '—' }}</td>
            <td>{{ formation.labAcronym }}</td>
            <td class="admin-actions">
              @if (scope.canEditProduction(formation.labAcronym)) {
                <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" pTooltip="Modifier" ariaLabel="Modifier la formation" (onClick)="openEdit(formation)" />
              }
              @if (scope.canManageLab(formation.labAcronym)) {
                <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" pTooltip="Supprimer" ariaLabel="Supprimer la formation" (onClick)="remove(formation)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr><td colspan="7" class="admin-empty">Aucune formation.</td></tr>
        </ng-template>
      </p-table>
    </section>

    <p-dialog [header]="editingId() ? 'Modifier la formation' : 'Nouvelle formation'" [visible]="dialogVisible()" (visibleChange)="dialogVisible.set($event)"
              [modal]="true" [style]="{ width: '44rem' }" [breakpoints]="{ '768px': '95vw' }" [draggable]="false">
      <form class="admin-form" [formGroup]="form" (ngSubmit)="save()" id="formation-form">
        <label class="admin-field"><span>Intitulé *</span><input pInputText formControlName="title" /></label>
        <div class="admin-form__grid">
          <label class="admin-field"><span>Type *</span>
            <p-select formControlName="type" [options]="typeOptions" optionLabel="label" optionValue="value" appendTo="body" />
          </label>
          <label class="admin-field"><span>Niveau</span>
            <p-select formControlName="level" [options]="levelOptions" optionLabel="label" optionValue="value" [showClear]="true" placeholder="—" appendTo="body" />
          </label>
          <label class="admin-field"><span>Spécialité</span><input pInputText formControlName="speciality" /></label>
          <label class="admin-field"><span>Durée</span><input pInputText formControlName="duration" placeholder="Ex. : 2 ans, 3 jours, 40 heures" /></label>
          <label class="admin-field"><span>Laboratoire *</span>
            <p-select formControlName="labAcronym" [options]="scope.writableLabOptions()" optionLabel="value" optionValue="value" appendTo="body" />
          </label>
        </div>
        <label class="admin-field"><span>Description</span><textarea pTextarea formControlName="description" rows="4" maxlength="4000"></textarea></label>
        <label class="admin-field"><span>Lien (programme, préinscription)</span><input pInputText type="url" formControlName="link" maxlength="1000" placeholder="https://…" /></label>
      </form>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
        <p-button label="Enregistrer" ariaLabel="Enregistrer" icon="pi pi-check" (onClick)="save()" [loading]="saving()" [disabled]="form.invalid" />
      </ng-template>
    </p-dialog>
  `
})
export class FormationsAdmin extends AdminCrudPage<FormationDTO> {
  private readonly formationsService = inject(FormationsService);
  private readonly fb = inject(FormBuilder);

  protected readonly typeOptions = FORMATION_TYPE_OPTIONS;
  protected readonly levelOptions = FORMATION_LEVEL_OPTIONS;
  protected readonly typeLabels: Record<string, string> = FORMATION_TYPE_LABELS;
  protected readonly levelLabels: Record<string, string> = FORMATION_LEVEL_LABELS;

  protected readonly form = this.fb.group({
    title: ['', Validators.required],
    type: ['FORMATION_CONTINUE' as FormationType, Validators.required],
    level: [null as FormationLevel | null],
    speciality: [''],
    duration: [''],
    description: [''],
    link: [''],
    labAcronym: ['', Validators.required]
  });

  protected fetch(lab: string | null) {
    return lab ? this.formationsService.findByLabAcronym(lab) : this.formationsService.findAll();
  }

  protected matches(formation: FormationDTO, term: string): boolean {
    return matchesSearch(term, formation.title, formation.speciality, formation.duration, formation.labAcronym,
      formation.type ? FORMATION_TYPE_LABELS[formation.type] : undefined,
      formation.level ? FORMATION_LEVEL_LABELS[formation.level] : undefined);
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.form.reset({ type: 'FORMATION_CONTINUE', level: null, labAcronym: this.scope.defaultLab() ?? '' });
    this.dialogVisible.set(true);
  }

  protected openEdit(formation: FormationDTO): void {
    this.editingId.set(formation.id ?? null);
    this.form.reset({
      title: formation.title ?? '',
      type: formation.type ?? 'FORMATION_CONTINUE',
      level: formation.level ?? null,
      speciality: formation.speciality ?? '',
      duration: formation.duration ?? '',
      description: formation.description ?? '',
      link: formation.link ?? '',
      labAcronym: formation.labAcronym ?? ''
    });
    this.dialogVisible.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const payload: FormationDTO = {
      title: value.title?.trim(),
      type: value.type ?? 'FORMATION_CONTINUE',
      level: value.level ?? null,
      speciality: value.speciality?.trim() || undefined,
      duration: value.duration?.trim() || undefined,
      description: value.description?.trim() || undefined,
      link: value.link?.trim() || undefined,
      labAcronym: value.labAcronym ?? undefined
    };
    const id = this.editingId();
    this.persist(id ? this.formationsService.update(id, payload) : this.formationsService.create(payload),
      id ? 'Formation mise à jour' : 'Formation ajoutée');
  }

  protected remove(formation: FormationDTO): void {
    this.askDelete(formation.title ?? 'cette formation', () => this.formationsService.delete(formation.id as string));
  }
}
