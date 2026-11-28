import { Routes } from '@angular/router';
import { LayoutPage } from './layout/layout-page';
import { Signin } from './features/public/auth/signin/signin';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [

  // HIDDEN LOGIN
  {
    path: 'private-backdoor-7',
    component: Signin,
    canActivate: [guestGuard],
    title: 'Connexion | ENSA Labs'
  },

  // PASSWORD RECOVERY (link sent by e-mail)
  {
    path: 'mot-de-passe-oublie',
    loadComponent: () => import('./features/public/auth/forgot-password/forgot-password').then(m => m.ForgotPassword),
    canActivate: [guestGuard],
    title: 'Mot de passe oublié | ENSA Labs'
  },
  {
    path: 'reinitialiser-mot-de-passe',
    loadComponent: () => import('./features/public/auth/reset-password/reset-password').then(m => m.ResetPassword),
    canActivate: [guestGuard],
    title: 'Nouveau mot de passe | ENSA Labs'
  },

  // PUBLIC WEBSITE (visitors only: a signed-in user stays in the dashboard)
  {
    path: '',
    component: LayoutPage,
    title: 'ENSA Labs',
    canActivate: [guestGuard],
    canActivateChild: [guestGuard],
    loadChildren: () =>
      import('./features/public/public.routes')
        .then(m => m.PUBLIC_ROUTES)
  },

  // PRIVATE DASHBOARD (signed-in users only; children re-check the session on every navigation)
  {
    path: 'private',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadChildren: () =>
      import('./features/private/private.routes')
        .then(m => m.PRIVATE_ROUTES)
  },

  // fallback
  { path: '**', redirectTo: '' }
];