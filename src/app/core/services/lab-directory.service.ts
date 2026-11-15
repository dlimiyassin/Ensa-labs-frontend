import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, shareReplay } from 'rxjs';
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

/** Lightweight, cached list of the labs used by the public navigation (navbar, footer). */
@Injectable({ providedIn: 'root' })
export class LabDirectoryService {
  private readonly labsService = inject(LabsService);

  private readonly labs$ = this.labsService.findAll().pipe(
    map((labs) => labs
      .filter((lab) => !!lab.acronym)
      .map((lab) => {
        const title = (lab.titleFr ?? lab.titleEn ?? '').trim();
        return {
          acronym: lab.acronym as string,
          title,
          shortTitle: lab.shortTitle?.trim() || deriveShortTitle(title)
        };
      })
      .sort((a, b) => a.acronym.localeCompare(b.acronym))),
    catchError(() => of<LabSummary[]>([])),
    shareReplay(1)
  );

  readonly labs = toSignal(this.labs$, { initialValue: [] as LabSummary[] });
}
