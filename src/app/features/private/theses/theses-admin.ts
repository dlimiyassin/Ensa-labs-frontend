import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { ThesisDTO, ThesisStatus } from '../../../core/models/api.models';
import { ThesesService } from '../../../core/services/theses.service';
import { AdminCrudPage } from '../shared/admin-crud-page';
import { matchesSearch, parseIsoDate, toIsoDate } from '../shared/admin-utils';
import { THESIS_STATUS_LABELS, THESIS_STATUS_OPTIONS } from '../shared/labels';
import { AdminPageHeaderComponent } from '../shared/page-header';

@Component({
  selector: 'app-theses-admin',
  imports: [
    FormsModule, ReactiveFormsModule, DatePipe, ButtonModule, DatePickerModule, DialogModule, InputNumberModule, InputTextModule,
    SelectModule, TableModule, TagModule, TextareaModule, TooltipModule, AdminPageHeaderComponent
  ],
  template: `
    <app-admin-page-header title="Thèses" subtitle="Thèses en cours et soutenues au sein des laboratoires."
      addLabel="Nouvelle thèse" [search]="search()" (searchChange)="search.set($event)" (add)="openCreate()">
      <p-select [options]="statusOptions" optionLabel="label" optionValue="value" [showClear]="true" placeholder="Tous les statuts"
                [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)" />
    </app-admin-page-header>

    <section class="admin-panel admin-panel--flush">
      <p-table [value]="visible()" [loading]="loading()" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50]"
               sortField="registrationYear" [sortOrder]="-1" dataKey="id">
        <ng-template #header>
          <tr>
            <th pSortableColumn="title">Sujet <p-sortIcon field="title" /></th>
            <th pSortableColumn="author">Doctorant <p-sortIcon field="author" /></th>
            <th>Encadrement</th>
            <th pSortableColumn="status">Statut <p-sortIcon field="status" /></th>
            <th pSortableColumn="registrationYear">Inscription <p-sortIcon field="registrationYear" /></th>
            <th pSortableColumn="defenseDate">Soutenance <p-sortIcon field="defenseDate" /></th>
            <th pSortableColumn="labAcronym">Labo <p-sortIcon field="labAcronym" /></th>
            <th style="width: 7rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-thesis>
          <tr>
            <td class="admin-cell-wrap"><strong>{{ thesis.title }}</strong></td>
            <td>{{ thesis.author }}</td>
            <td>
              {{ thesis.supervisor || '—' }}
              @if (thesis.coSupervisor) { <br /><small>Co-encadrant : {{ thesis.coSupervisor }}</small> }
            </td>
            <td><p-tag [value]="statusLabels[thesis.status] || thesis.status" [severity]="thesis.status === 'DEFENDED' ? 'success' : 'info'" /></td>
            <td>{{ thesis.registrationYear || '—' }}</td>
            <td>{{ thesis.defenseDate ? (thesis.defenseDate | date: 'dd/MM/yyyy') : '—' }}</td>
            <td>{{ thesis.labAcronym }}</td>
            <td class="admin-actions">
              @if (scope.canEditProduction(thesis.labAcronym)) {
                <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" pTooltip="Modifier" ariaLabel="Modifier la thèse" (onClick)="openEdit(thesis)" />
              }
              @if (scope.canManageLab(thesis.labAcronym)) {
                <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" pTooltip="Supprimer" ariaLabel="Supprimer la thèse" (onClick)="remove(thesis)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr><td colspan="8" class="admin-empty">Aucune thèse.</td></tr>
        </ng-template>
      </p-table>
    </section>

    <p-dialog [header]="editingId() ? 'Modifier la thèse' : 'Nouvelle thèse'" [visible]="dialogVisible()" (visibleChange)="dialogVisible.set($event)"
              [modal]="true" [style]="{ width: '42rem' }" [breakpoints]="{ '768px': '95vw' }" [draggable]="false">
      <form class="admin-form" [formGroup]="form" (ngSubmit)="save()" id="thesis-form">
        <label class="admin-field"><span>Sujet *</span><textarea pTextarea formControlName="title" rows="2"></textarea></label>
        <div class="admin-form__grid">
          <label class="admin-field"><span>Doctorant *</span><input pInputText formControlName="author" /></label>
          <label class="admin-field"><span>Encadrant principal</span><input pInputText formControlName="supervisor" /></label>
          <label class="admin-field"><span>Co-encadrant</span><input pInputText formControlName="coSupervisor" /></label>
          <label class="admin-field"><span>Statut *</span>
            <p-select formControlName="status" [options]="statusOptions" optionLabel="label" optionValue="value" appendTo="body" />
          </label>
          <label class="admin-field"><span>Année d'inscription</span>
            <p-inputnumber formControlName="registrationYear" [useGrouping]="false" [min]="1950" [max]="2100" />
          </label>
          @if (formStatus() === 'DEFENDED') {
            <label class="admin-field"><span>Date de soutenance *</span>
              <p-datepicker formControlName="defenseDate" dateFormat="dd/mm/yy" [showIcon]="true" [showButtonBar]="true" appendTo="body" />
            </label>
          }
          <label class="admin-field"><span>Laboratoire *</span>
            <p-select formControlName="labAcronym" [options]="scope.writableLabOptions()" optionLabel="value" optionValue="value" appendTo="body" />
          </label>
        </div>
        @if (formStatus() === 'DEFENDED' && !form.controls.defenseDate.value && form.touched) {
          <small class="admin-error">Indiquez la date de soutenance.</small>
        }
      </form>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
        <p-button label="Enregistrer" ariaLabel="Enregistrer" icon="pi pi-check" (onClick)="save()" [loading]="saving()"
                  [disabled]="form.invalid || (formStatus() === 'DEFENDED' && !form.controls.defenseDate.value)" />
      </ng-template>
    </p-dialog>
  `
})
export class ThesesAdmin extends AdminCrudPage<ThesisDTO> {
  private readonly thesesService = inject(ThesesService);
  private readonly fb = inject(FormBuilder);

  protected readonly statusOptions = THESIS_STATUS_OPTIONS;
  protected readonly statusLabels: Record<string, string> = THESIS_STATUS_LABELS;
  protected readonly statusFilter = signal<ThesisStatus | null>(null);

  protected readonly visible = computed(() => {
    const status = this.statusFilter();
    return status ? this.filtered().filter((thesis) => thesis.status === status) : this.filtered();
  });

  protected readonly form = this.fb.group({
    title: ['', Validators.required],
    author: ['', Validators.required],
    supervisor: [''],
    coSupervisor: [''],
    status: ['ONGOING' as ThesisStatus, Validators.required],
    registrationYear: [null as number | null],
    defenseDate: [null as Date | null],
    labAcronym: ['', Validators.required]
  });

  protected readonly formStatus = toSignal(this.form.controls.status.valueChanges, { initialValue: 'ONGOING' as ThesisStatus | null });

  protected fetch(lab: string | null) {
    return lab ? this.thesesService.findByLabAcronym(lab) : this.thesesService.findAll();
  }

  protected matches(thesis: ThesisDTO, term: string): boolean {
    return matchesSearch(term, thesis.title, thesis.author, thesis.supervisor, thesis.coSupervisor, thesis.labAcronym, thesis.registrationYear,
      thesis.status ? THESIS_STATUS_LABELS[thesis.status] : undefined);
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.form.reset({ status: 'ONGOING', labAcronym: this.scope.defaultLab() ?? '', defenseDate: null, registrationYear: null });
    this.dialogVisible.set(true);
  }

  protected openEdit(thesis: ThesisDTO): void {
    this.editingId.set(thesis.id ?? null);
    this.form.reset({
      title: thesis.title ?? '',
      author: thesis.author ?? '',
      supervisor: thesis.supervisor ?? '',
      coSupervisor: thesis.coSupervisor ?? '',
      status: thesis.status ?? 'ONGOING',
      registrationYear: thesis.registrationYear ?? null,
      defenseDate: parseIsoDate(thesis.defenseDate),
      labAcronym: thesis.labAcronym ?? ''
    });
    this.dialogVisible.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const defended = value.status === 'DEFENDED';
    const payload: ThesisDTO = {
      title: value.title?.trim(),
      author: value.author?.trim(),
      supervisor: value.supervisor?.trim() || undefined,
      coSupervisor: value.coSupervisor?.trim() || undefined,
      status: value.status ?? 'ONGOING',
      registrationYear: value.registrationYear ?? null,
      defenseDate: defended ? toIsoDate(value.defenseDate) : null,
      labAcronym: value.labAcronym ?? undefined
    };
    const id = this.editingId();
    this.persist(id ? this.thesesService.update(id, payload) : this.thesesService.create(payload),
      id ? 'Thèse mise à jour' : 'Thèse ajoutée');
  }

  protected remove(thesis: ThesisDTO): void {
    this.askDelete(thesis.title ?? 'cette thèse', () => this.thesesService.delete(thesis.id as string));
  }
}
