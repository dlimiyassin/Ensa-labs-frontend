import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { ScientificEventDTO, ScientificEventType } from '../../../core/models/api.models';
import { ScientificEventsService } from '../../../core/services/scientific-events.service';
import { AdminCrudPage } from '../shared/admin-crud-page';
import { matchesSearch, parseIsoDate, toIsoDate } from '../shared/admin-utils';
import { ImageUploadComponent } from '../shared/image-upload';
import { EVENT_TYPE_LABELS, EVENT_TYPE_OPTIONS } from '../shared/labels';
import { AdminPageHeaderComponent } from '../shared/page-header';

@Component({
  selector: 'app-events-admin',
  imports: [
    ReactiveFormsModule, DatePipe, ButtonModule, DatePickerModule, DialogModule, InputTextModule, SelectModule, TableModule, TagModule,
    TextareaModule, TooltipModule, AdminPageHeaderComponent, ImageUploadComponent
  ],
  template: `
    <app-admin-page-header title="Événements scientifiques" subtitle="Conférences, séminaires, workshops et journées d'étude organisés par les laboratoires."
      addLabel="Nouvel événement" [search]="search()" (searchChange)="search.set($event)" (add)="openCreate()" />

    <section class="admin-panel admin-panel--flush">
      <p-table [value]="filtered()" [loading]="loading()" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50]"
               sortField="startDate" [sortOrder]="-1" dataKey="id">
        <ng-template #header>
          <tr>
            <th pSortableColumn="title">Titre <p-sortIcon field="title" /></th>
            <th pSortableColumn="type">Type <p-sortIcon field="type" /></th>
            <th pSortableColumn="startDate">Dates <p-sortIcon field="startDate" /></th>
            <th>Lieu</th>
            <th pSortableColumn="labAcronym">Labo <p-sortIcon field="labAcronym" /></th>
            <th style="width: 7rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-event>
          <tr>
            <td class="admin-cell-wrap">
              <strong>{{ event.title }}</strong>
              @if (event.organizers) { <div class="admin-muted">{{ event.organizers }}</div> }
            </td>
            <td><p-tag [value]="typeLabels[event.type] || event.type" severity="info" /></td>
            <td>
              {{ event.startDate | date: 'dd/MM/yyyy' }}
              @if (event.endDate && event.endDate !== event.startDate) { – {{ event.endDate | date: 'dd/MM/yyyy' }} }
            </td>
            <td class="admin-cell-wrap">{{ event.location || '—' }}</td>
            <td>{{ event.labAcronym }}</td>
            <td class="admin-actions">
              @if (scope.canEditProduction(event.labAcronym)) {
                <p-button icon="pi pi-pencil" [text]="true" [rounded]="true" pTooltip="Modifier" ariaLabel="Modifier l'événement" (onClick)="openEdit(event)" />
              }
              @if (scope.canManageLab(event.labAcronym)) {
                <p-button icon="pi pi-trash" [text]="true" [rounded]="true" severity="danger" pTooltip="Supprimer" ariaLabel="Supprimer l'événement" (onClick)="remove(event)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr><td colspan="6" class="admin-empty">Aucun événement.</td></tr>
        </ng-template>
      </p-table>
    </section>

    <p-dialog [header]="editingId() ? 'Modifier l’événement' : 'Nouvel événement'" [visible]="dialogVisible()" (visibleChange)="dialogVisible.set($event)"
              [modal]="true" [style]="{ width: '46rem' }" [breakpoints]="{ '768px': '95vw' }" [draggable]="false">
      <form class="admin-form" [formGroup]="form" (ngSubmit)="save()" id="event-form">
        <app-image-upload folder="events" [path]="form.controls.image.value" (pathChange)="form.controls.image.setValue($event ?? null)" />
        <label class="admin-field"><span>Titre *</span><textarea pTextarea formControlName="title" rows="2"></textarea></label>
        <div class="admin-form__grid">
          <label class="admin-field"><span>Type *</span>
            <p-select formControlName="type" [options]="typeOptions" optionLabel="label" optionValue="value" appendTo="body" />
          </label>
          <label class="admin-field"><span>Laboratoire *</span>
            <p-select formControlName="labAcronym" [options]="scope.writableLabOptions()" optionLabel="value" optionValue="value" appendTo="body" />
          </label>
          <label class="admin-field"><span>Date de début *</span>
            <p-datepicker formControlName="startDate" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" />
          </label>
          <label class="admin-field"><span>Date de fin</span>
            <p-datepicker formControlName="endDate" dateFormat="dd/mm/yy" [showIcon]="true" [showButtonBar]="true" appendTo="body" />
          </label>
          <label class="admin-field"><span>Lieu</span><input pInputText formControlName="location" /></label>
          <label class="admin-field"><span>Organisateurs</span><input pInputText formControlName="organizers" /></label>
          <label class="admin-field admin-field--wide"><span>Lien</span><input pInputText formControlName="link" placeholder="https://..." /></label>
        </div>
        @if (form.controls.link.invalid) {
          <small class="admin-error">Le lien doit commencer par http:// ou https://</small>
        }
        @if (datesInverted()) {
          <small class="admin-error">La date de fin est avant la date de début.</small>
        }
        <label class="admin-field"><span>Description</span><textarea pTextarea formControlName="description" rows="4" maxlength="4000"></textarea></label>
      </form>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
        <p-button label="Enregistrer" ariaLabel="Enregistrer" icon="pi pi-check" (onClick)="save()" [loading]="saving()"
                  [disabled]="form.invalid || datesInverted()" />
      </ng-template>
    </p-dialog>
  `
})
export class EventsAdmin extends AdminCrudPage<ScientificEventDTO> {
  private readonly eventsService = inject(ScientificEventsService);
  private readonly fb = inject(FormBuilder);

  protected readonly typeOptions = EVENT_TYPE_OPTIONS;
  protected readonly typeLabels: Record<string, string> = EVENT_TYPE_LABELS;

  protected readonly form = this.fb.group({
    title: ['', Validators.required],
    type: ['CONFERENCE' as ScientificEventType, Validators.required],
    startDate: [null as Date | null, Validators.required],
    endDate: [null as Date | null],
    location: [''],
    organizers: [''],
    link: ['', Validators.pattern(/^https?:\/\/\S+$/)],
    description: [''],
    image: [null as string | null],
    labAcronym: ['', Validators.required]
  });

  protected fetch(lab: string | null) {
    return lab ? this.eventsService.findByLabAcronym(lab) : this.eventsService.findAll();
  }

  protected matches(event: ScientificEventDTO, term: string): boolean {
    return matchesSearch(term, event.title, event.location, event.organizers, event.labAcronym,
      event.type ? EVENT_TYPE_LABELS[event.type] : undefined);
  }

  protected datesInverted(): boolean {
    const { startDate, endDate } = this.form.getRawValue();
    return !!startDate && !!endDate && endDate < startDate;
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.form.reset({ type: 'CONFERENCE', labAcronym: this.scope.defaultLab() ?? '', startDate: null, endDate: null, image: null });
    this.dialogVisible.set(true);
  }

  protected openEdit(event: ScientificEventDTO): void {
    this.editingId.set(event.id ?? null);
    this.form.reset({
      title: event.title ?? '',
      type: event.type ?? 'CONFERENCE',
      startDate: parseIsoDate(event.startDate),
      endDate: parseIsoDate(event.endDate),
      location: event.location ?? '',
      organizers: event.organizers ?? '',
      link: event.link ?? '',
      description: event.description ?? '',
      image: event.image ?? null,
      labAcronym: event.labAcronym ?? ''
    });
    this.dialogVisible.set(true);
  }

  protected save(): void {
    if (this.form.invalid || this.datesInverted()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const payload: ScientificEventDTO = {
      title: value.title?.trim(),
      type: value.type ?? 'CONFERENCE',
      startDate: toIsoDate(value.startDate),
      endDate: toIsoDate(value.endDate),
      location: value.location?.trim() || undefined,
      organizers: value.organizers?.trim() || undefined,
      link: value.link?.trim() || undefined,
      description: value.description?.trim() || undefined,
      image: value.image,
      labAcronym: value.labAcronym ?? undefined
    };
    const id = this.editingId();
    this.persist(id ? this.eventsService.update(id, payload) : this.eventsService.create(payload),
      id ? 'Événement mis à jour' : 'Événement ajouté');
  }

  protected remove(event: ScientificEventDTO): void {
    this.askDelete(event.title ?? 'cet événement', () => this.eventsService.delete(event.id as string));
  }
}
