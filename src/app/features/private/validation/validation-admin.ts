import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, map, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { PublicationDTO } from '../../../core/models/api.models';
import { PublicationsService } from '../../../core/services/publications.service';
import { AdminCrudPage } from '../shared/admin-crud-page';
import { apiErrorMessage, matchesSearch } from '../shared/admin-utils';
import { PUBLICATION_TYPE_LABELS } from '../shared/labels';
import { AdminPageHeaderComponent } from '../shared/page-header';
import { PublicationDuplicatesComponent } from '../shared/publication-duplicates';

type Decision = 'validate' | 'reject';

/**
 * Review queue of the lab director / team leaders: publications submitted by researchers,
 * approved (optional comment) or rejected (comment required, shown to the author).
 */
@Component({
  selector: 'app-validation-admin',
  imports: [DatePipe, FormsModule, ButtonModule, DialogModule, TableModule, TagModule, TextareaModule, TooltipModule,
    AdminPageHeaderComponent, PublicationDuplicatesComponent],
  template: `
    <app-admin-page-header title="À valider"
      subtitle="Publications et communications soumises par les chercheurs. Une fois validées, elles apparaissent sur le site public."
      [search]="search()" (searchChange)="search.set($event)" />

    <section class="admin-panel admin-panel--flush">
      <p-table [value]="filtered()" [loading]="loading()" [paginator]="true" [rows]="10" sortField="submittedAt" [sortOrder]="-1" dataKey="id">
        <ng-template #header>
          <tr>
            <th pSortableColumn="title">Publication <p-sortIcon field="title" /></th>
            <th pSortableColumn="type">Type <p-sortIcon field="type" /></th>
            <th pSortableColumn="createdByName">Soumise par <p-sortIcon field="createdByName" /></th>
            <th pSortableColumn="submittedAt">Le <p-sortIcon field="submittedAt" /></th>
            <th style="width: 12rem"></th>
          </tr>
        </ng-template>
        <ng-template #body let-publication>
          <tr>
            <td class="admin-cell-wrap">
              <strong>{{ publication.title }}</strong>
              <div class="admin-muted">{{ summary(publication) }}</div>
            </td>
            <td><p-tag [value]="typeLabels[publication.type] || publication.type" [severity]="publication.type === 'COMMUNICATION' ? 'warn' : 'info'" /></td>
            <td>{{ publication.createdByName || '—' }}</td>
            <td>{{ publication.submittedAt ? (publication.submittedAt | date: 'dd/MM/yyyy') : '—' }}</td>
            <td class="admin-actions">
              <p-button label="Examiner" ariaLabel="Examiner" icon="pi pi-eye" size="small" [outlined]="true" (onClick)="open(publication)" />
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr><td colspan="5" class="admin-empty"><i class="pi pi-check-circle"></i> Aucune publication en attente.</td></tr>
        </ng-template>
      </p-table>
    </section>

    <p-dialog header="Examiner la publication" [visible]="dialogVisible()" (visibleChange)="dialogVisible.set($event)"
              [modal]="true" [style]="{ width: '44rem' }" [breakpoints]="{ '768px': '95vw' }" [draggable]="false">
      @if (selected(); as publication) {
        <div class="admin-form">
          <dl class="admin-definition">
            <div><dt>Titre</dt><dd>{{ publication.title }}</dd></div>
            <div><dt>Auteurs</dt><dd>{{ (publication.authors || []).join(', ') || '—' }}</dd></div>
            <div><dt>Type</dt><dd>{{ typeLabels[publication.type || ''] || publication.type }} · {{ publication.publicationYear || 's. d.' }}</dd></div>
            <div><dt>Support</dt><dd>{{ publication.journal || publication.conference || '—' }} @if (publication.pages) { · p. {{ publication.pages }} }</dd></div>
            <div><dt>Source</dt>
              <dd>
                @if (publication.doi) { <a [href]="'https://doi.org/' + publication.doi" target="_blank" rel="noopener">DOI {{ publication.doi }}</a> }
                @if (publication.doi && publication.link) { · }
                @if (publication.link) { <a [href]="publication.link" target="_blank" rel="noopener">Lien</a> }
                @if (!publication.doi && !publication.link) { — }
              </dd>
            </div>
            <div><dt>Soumise par</dt><dd>{{ publication.createdByName || '—' }} · {{ publication.labAcronym }}</dd></div>
          </dl>

          <app-publication-duplicates [matches]="duplicates()" />

          @if (scope.canWrite()) {
            <label class="admin-field"><span>Commentaire <small>(obligatoire pour rejeter, visible par l'auteur)</small></span>
              <textarea pTextarea rows="3" [ngModel]="comment()" (ngModelChange)="comment.set($event)" maxlength="2000"></textarea>
            </label>
          }
        </div>
      }
      <ng-template #footer>
        <p-button [label]="scope.canWrite() ? 'Annuler' : 'Fermer'" severity="secondary" [text]="true" (onClick)="closeDialog()" />
        @if (scope.canWrite()) {
          <p-button label="Rejeter" ariaLabel="Rejeter" icon="pi pi-times" severity="danger" [outlined]="true" [disabled]="!comment().trim()"
                    pTooltip="Un commentaire est nécessaire" [tooltipDisabled]="!!comment().trim()"
                    [loading]="saving() && decision() === 'reject'" (onClick)="decide('reject')" />
          <p-button label="Valider" ariaLabel="Valider" icon="pi pi-check" severity="success" [loading]="saving() && decision() === 'validate'" (onClick)="decide('validate')" />
        }
      </ng-template>
    </p-dialog>
  `
})
export class ValidationAdmin extends AdminCrudPage<PublicationDTO> {
  private readonly publicationsService = inject(PublicationsService);

  protected readonly typeLabels: Record<string, string> = PUBLICATION_TYPE_LABELS;
  protected readonly selected = signal<PublicationDTO | null>(null);
  protected readonly comment = signal('');
  protected readonly decision = signal<Decision | null>(null);
  protected readonly duplicates = signal<PublicationDTO[]>([]);

  /** "Authors · Journal · 2024 · LaRESI", skipping what is missing. */
  protected summary(publication: PublicationDTO): string {
    return [(publication.authors ?? []).join(', '), publication.journal || publication.conference, publication.publicationYear, publication.labAcronym]
      .filter((part) => part !== undefined && part !== null && part !== '')
      .join(' · ');
  }

  protected fetch(lab: string | null) {
    return this.publicationsService.findForManagement().pipe(
      map((items) => items.filter((publication) => publication.status === 'PENDING' && publication.canReview)),
      map((items) => (lab ? items.filter((publication) => publication.labAcronym === lab) : items))
    );
  }

  protected matches(publication: PublicationDTO, term: string): boolean {
    return matchesSearch(term, publication.title, publication.journal, publication.conference, publication.publicationYear,
      publication.labAcronym, publication.createdByName, ...(publication.authors ?? []));
  }

  protected open(publication: PublicationDTO): void {
    this.selected.set(publication);
    this.comment.set('');
    this.duplicates.set([]);
    this.dialogVisible.set(true);
    this.publicationsService.findDuplicates({
      doi: publication.doi,
      title: publication.title,
      year: publication.publicationYear ?? null,
      excludeId: publication.id
    }).pipe(catchError(() => of<PublicationDTO[]>([]))).subscribe((matches) => this.duplicates.set(matches));
  }

  protected decide(decision: Decision): void {
    const publication = this.selected();
    if (!this.scope.canWrite() || !publication?.id) return;
    const comment = this.comment().trim();
    if (decision === 'reject' && !comment) return;
    this.decision.set(decision);
    this.saving.set(true);
    const request = decision === 'validate'
      ? this.publicationsService.validate(publication.id, comment)
      : this.publicationsService.reject(publication.id, comment);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.dialogVisible.set(false);
        this.messages.add({
          severity: 'success',
          summary: decision === 'validate' ? 'Publication validée' : 'Publication rejetée',
          detail: decision === 'validate' ? 'Elle est maintenant visible sur le site public.' : "L'auteur verra votre commentaire."
        });
        this.reload();
      },
      error: (err) => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: 'Erreur', detail: apiErrorMessage(err), life: 6000 });
      }
    });
  }
}
