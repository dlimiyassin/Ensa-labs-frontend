import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { API_BASE_URL } from '../../../../core/api-config';
import { AuthService } from '../../../../core/auth/auth.service';

interface TestProfile {
  id: string;
  label: string;
}

interface TestProfileCredentials {
  email: string;
  password: string;
}

@Component({
  selector: 'app-signin',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './signin.html',
  styleUrl: './signin.css'
})
export class Signin {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly testProfilesUrl = `${API_BASE_URL}/api/test-profiles`;

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);
  readonly testProfiles = signal<TestProfile[]>([
    { id: 'super-admin', label: 'Super administrateur' },
    { id: 'lab-director', label: 'Directeur de laboratoire' },
    { id: 'team-leader', label: 'Responsable d’équipe' },
    { id: 'researcher', label: 'Chercheur' }
  ]);
  readonly isLoadingTestCredentials = signal(false);
  readonly testProfileError = signal<string | null>(null);

  readonly signinForm = this.formBuilder.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(4)]]
  });

  constructor() {
    this.http.get<TestProfile[]>(this.testProfilesUrl)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profiles) => {
          if (profiles.length) this.testProfiles.set(profiles);
        },
        error: () => {}
      });
  }

  selectTestProfile(select: HTMLSelectElement): void {
    const profileId = select.value;
    select.value = '';
    if (this.isSubmitting() || this.isLoadingTestCredentials() ||
        !this.testProfiles().some((profile) => profile.id === profileId)) {
      return;
    }

    this.isLoadingTestCredentials.set(true);
    this.testProfileError.set(null);
    this.http.get<TestProfileCredentials>(`${this.testProfilesUrl}/${encodeURIComponent(profileId)}`)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingTestCredentials.set(false))
      )
      .subscribe({
        next: ({ email, password }) => {
          this.signinForm.setValue({ username: email, password });
          this.showPassword.set(false);
          this.errorMessage.set(null);
        },
        error: (error: HttpErrorResponse) => this.testProfileError.set(
          error.status === 401 || error.status === 404
            ? 'Ouvrez le lien privé de test pour remplir les champs.'
            : 'Impossible de récupérer ce profil de test.'
        )
      });
  }

  submit(): void {
    if (this.isSubmitting() || this.isLoadingTestCredentials()) {
      return;
    }

    if (this.signinForm.invalid) {
      this.signinForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.authService
      .login(this.signinForm.getRawValue())
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          void this.router.navigateByUrl(returnUrl?.startsWith('/private') ? returnUrl : '/private');
        },
        error: (error: unknown) => {
          const status = error instanceof HttpErrorResponse ? error.status : -1;
          this.errorMessage.set(status === 0
            ? 'Serveur injoignable. Vérifiez que le backend est démarré.'
            : 'Identifiants incorrects ou compte désactivé.');
        }
      });
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }
}
