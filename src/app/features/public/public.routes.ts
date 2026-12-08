import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { Presentation } from './presentation/presentation';
import { LabPresentation } from './laboratoires/lab-presentation/lab-presentation';
import { Productions } from './productions/productions';
import { Equipements } from './ressources/equipements/equipements';
import { Competences } from './ressources/competences/competences';
import { PartenariatsIndustriels } from './colaborations/partenariats-industriels/partenariats';
import { Partenariats } from './colaborations/partenariats/partenariats';

export const PUBLIC_ROUTES: Routes = [

  {
    path: '',
    component: Presentation
  },

  {
    path: 'laboratoires/:code',
    children: [
      { path: '', component: LabPresentation }
    ]
  },

  // Publications, events and formations of a lab: one page each, the lab in the address
  ...(['publications', 'evenements', 'formations'] as const).flatMap((page) => [
    { path: page, component: Productions, data: { page } },
    { path: `${page}/:code`, component: Productions, data: { page } }
  ]),

  // Former "Production" page: /production/:lab#tab or /production/theses...
  { path: 'production', redirectTo: legacyProductionRedirect, pathMatch: 'full' },
  { path: 'production/:code', redirectTo: legacyProductionRedirect },

  // Resources (global)
  {
    path: 'ressources',
    children: [
      { path: 'equipements', component: Equipements },
      { path: 'competences', component: Competences }
    ]
  },

  // Partenariats (global)
  {
    path: 'partenariats',
    children: [
      { path: '', component: Partenariats },
      { path: 'industriels', component: PartenariatsIndustriels }
    ]
  }

];

/**
 * Sends an address of the former "Production" page to the page that now holds its content:
 * theses are under Formations > Formations doctorales.
 */
function legacyProductionRedirect({ params, fragment }: { params: Record<string, string>; fragment: string | null }) {
  const code = (params['code'] ?? '').toLowerCase();
  const tab = (['publications', 'communications', 'theses', 'evenements', 'formations'].includes(code) ? code : fragment ?? '').toLowerCase();
  const lab = ['publications', 'communications', 'theses', 'evenements', 'formations'].includes(code) ? [] : [params['code']].filter(Boolean);
  const router = inject(Router);
  switch (tab) {
    case 'theses':
      return router.createUrlTree(['/formations', ...lab], { fragment: 'doctorat' });
    case 'evenements':
      return router.createUrlTree(['/evenements', ...lab]);
    case 'formations':
      return router.createUrlTree(['/formations', ...lab]);
    default:
      return router.createUrlTree(['/publications', ...lab]);
  }
}
