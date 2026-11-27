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
        { username: 'allaoui.rabha' },
        { username: 'soufiane.belhouideg' }
      ]
    },
    {
      label: "Chefs d'équipe",
      accounts: [
        { username: 'salwa.tsouli sarhir' },
        { username: 'taj eddine.khalili' }
      ]
    },
    {
      label: 'Chercheurs — LaRESI',
      accounts: [
        { username: 'el alaoui.mohamed' },
        { username: 'achkari begdouri.oussama' },
        { username: 'aouraghe.ibtissam' },
        { username: 'bakhadach.idris' },
        { username: 'bouaouid.mohamed' },
        { username: 'bouikhalene.belaid' },
        { username: 'elbaghazaoui.bahaa eddine' },
        { username: 'ennahbaoui.mohamed' },
        { username: 'esswidi.ayoub' },
        { username: 'gouskir.mohamed' },
        { username: 'hachimi.abdelfattah' },
        { username: 'hassoune.abdelilah' },
        { username: 'hidki.rachid' },
        { username: 'ouanan.hamid' },
        { username: 'ounachad.khalid' },
        { username: 'sadiki.hamid' },
        { username: 'tannouch.adil' }
      ]
    },
    {
      label: 'Chercheurs — LRSTA',
      accounts: [
        { username: 'aziz.hirri' },
        { username: 'ayoub.hallouti' },
        { username: 'hasna.chakir' },
        { username: 'ismail.ezzaraa' },
        { username: 'kaab.mohamed' },
        { username: 'mostapha.oulcaid' },
        { username: 'sabil.mohamed' },
        { username: 'siham.ourouadi' },
        { username: 'soukaina.essaghir' },
        { username: 'yahya.rokni' }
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
   * The admin password is not derived from the seed, so it stays empty.
   */
  private seedPasswordFor(username: string): string {
    if (!username || username === 'admin') {
      return '';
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
