import { Component, input } from '@angular/core';
import { PublicationDTO } from '../../../core/models/api.models';
import { PUBLICATION_STATUS_LABELS } from './labels';

/** Warning box listing records that look like the one being entered or reviewed. */
@Component({
  selector: 'app-publication-duplicates',
  template: `
    @if (matches().length > 0) {
      <div class="admin-warning" role="status">
        <i class="pi pi-exclamation-triangle"></i>
        <div>
          <strong>Doublon possible</strong>
          <p>{{ matches().length === 1 ? 'Une publication existante a' : matches().length + ' publications existantes ont' }}
            le même DOI, ou le même titre et la même année :</p>
          <ul>
            @for (item of matches(); track item.id) {
              <li>
                {{ item.title }} ({{ item.publicationYear || 's. d.' }}, {{ item.labAcronym }})
                @if (item.status) { — {{ statusLabels[item.status] }} }
                @if (item.doi) { <span class="admin-muted"> · DOI {{ item.doi }}</span> }
              </li>
            }
          </ul>
        </div>
      </div>
    }
  `
})
export class PublicationDuplicatesComponent {
  readonly matches = input<PublicationDTO[]>([]);
  protected readonly statusLabels = PUBLICATION_STATUS_LABELS;
}
