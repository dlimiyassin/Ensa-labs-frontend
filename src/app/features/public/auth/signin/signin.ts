import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, of } from 'rxjs';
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

/** Default password of the seeded admin account (UserSeeder.DEFAULT_ADMIN_PASSWORD). */
const SEED_ADMIN_PASSWORD = 'AA111';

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
  readonly testProfiles = signal<TestProfile[]>([]);
  readonly isLoadingTestCredentials = signal(false);
  readonly testProfileError = signal<string | null>(null);

  readonly signinForm = this.formBuilder.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(4)]]
  });

  constructor() {
    this.http.get<TestProfile[]>(this.testProfilesUrl)
      .pipe(catchError(() => of([])), takeUntilDestroyed(this.destroyRef))
      .subscribe((profiles) => this.testProfiles.set(profiles));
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
          [401, 403, 404].includes(error.status)
            ? 'Session de test expirée. Ouvrez de nouveau le lien privé.'
            : 'Impossible de récupérer ce profil de test.'
        )
      });
  }

  readonly accountGroups = [
    {
      label: 'Super-administrateur',
      accounts: [
        { username: 'admin' }
      ]
    },
    {
      label: 'Directeurs de laboratoire',
      accounts: [
        { username: 'rabha.allaoui' },
        { username: 'soufiane.belhouideg' }
      ]
    },
    {
      label: 'Directeurs adjoints',
      accounts: [
        { username: 'mohamed.el alaoui' },
        { username: 'aziz.hirri' }
      ]
    },
    {
      label: "Chefs d'équipe",
      accounts: [
        { username: 'taj eddine.khalili' },
        { username: 'salwa.tsouli sarhir' }
      ]
    },
    {
      label: 'Chercheurs — LaRESI',
      accounts: [
        { username: 'bahaa eddine.elbaghazaoui' },
        { username: 'hamza.touil' },
        { username: 'hamid.sadiki' },
        { username: 'hamid.ouanan' },
        { username: 'khalid.ounachad' }
      ]
    },
    {
      label: 'Chercheurs — LRSTA',
      accounts: [
        { username: 'mostapha.oulcaid' },
        { username: 'hasna.chakir' },
        { username: 'karim.lahlou' }
      ]
    },
    {
      label: 'Doctorants',
      accounts: [
        { username: 'hajar.abdeljalili' },
        { username: 'abdelaati.bourzik' },
        { username: 'abderrazzak.ait ouaddi' },
        { username: 'abdelhak.ouzguid' }
      ]
    }
  ];

  selectAccount(username: string): void {
    this.signinForm.patchValue({
      username: username,
      password: this.seedPasswordFor(username)
    });

    this.signinForm.markAsUntouched();
    this.signinForm.markAsPristine();
    this.errorMessage.set(null);
    this.showPassword.set(false);
  }

  /**
   * Seeded researchers use their CIN as password: (firstName + lastName) in
   * upper case, cut or padded with zeros to 8 characters (see UserSeeder).
   * The username is "firstname.lastname", so the CIN can be rebuilt from it.
   * The seeded admin uses the default admin password of UserSeeder.
   */
  private seedPasswordFor(username: string): string {
    if (!username) {
      return '';
    }
    if (username === 'admin') {
      return SEED_ADMIN_PASSWORD;
    }
    return (username.replace('.', '').toUpperCase() + '00000000').substring(0, 8);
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
          const returnUrl =
            this.route.snapshot.queryParamMap.get('returnUrl');

          void this.router.navigateByUrl(
            returnUrl?.startsWith('/private')
              ? returnUrl
              : '/private'
          );
        },
        error: (error: unknown) => {
          const status =
            error instanceof HttpErrorResponse
              ? error.status
              : -1;

          this.errorMessage.set(
            status === 0
              ? 'Serveur injoignable. Vérifiez que le backend est démarré.'
              : 'Identifiants incorrects ou compte désactivé.'
          );
        }
      });
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }
}
