import { computed, inject, Injectable, signal } from '@angular/core';
import { LabSummaryDTO } from '../models/api.models';
import { LabsService } from './labs.service';

export interface LabSummary {
  readonly acronym: string;
  /** Full French title. */
  readonly title: string;
  /** Short name that fits the navigation menu. */
  readonly shortTitle: string;
}

const MAX_SHORT_TITLE = 40;

/**
 * Menu name of a lab when none is set in the dashboard: the full title without
 * "Laboratoire de Recherche en ..." and without the trailing "(ACRONYM)", cut to fit.
 */
export function deriveShortTitle(title: string): string {
  const core = title
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/^laboratoire\s+(de\s+recherche\s+)?(en|de|des|du|d['’])\s*/i, '')
    .trim();
  const value = core.charAt(0).toUpperCase() + core.slice(1);
  if (value.length <= MAX_SHORT_TITLE) return value;
  const cut = value.slice(0, MAX_SHORT_TITLE);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : MAX_SHORT_TITLE)}…`;
}

/**
 * Lab list of the public website (navbar, footer, home page), loaded once from the
 * lightweight /api/labs/summary endpoint. The request starts when the app boots
 * (see app.config.ts) so the menus are ready before the first click.
 */
@Injectable({ providedIn: 'root' })
export class LabDirectoryService {
  private readonly labsService = inject(LabsService);

  private readonly summariesState = signal<LabSummaryDTO[]>([]);
  private readonly loadedState = signal(false);
  private readonly failedState = signal(false);

  /** Raw summaries (members count, axes...), sorted by acronym. */
  readonly summaries = this.summariesState.asReadonly();
  /** True once the request has answered, successfully or not. */
  readonly loaded = this.loadedState.asReadonly();
  readonly failed = this.failedState.asReadonly();

  /** Navigation entries. */
  readonly labs = computed<LabSummary[]>(() => this.summariesState()
    .filter((lab) => !!lab.acronym)
    .map((lab) => {
      const title = (lab.titleFr ?? lab.titleEn ?? '').trim();
      return {
        acronym: lab.acronym as string,
        title,
        shortTitle: lab.shortTitle?.trim() || deriveShortTitle(title)
      };
    }));

  constructor() {
    this.labsService.findSummaries().subscribe({
      next: (labs) => {
        this.summariesState.set(labs);
        this.loadedState.set(true);
      },
      error: () => {
        this.failedState.set(true);
        this.loadedState.set(true);
      }
    });
  }
}
