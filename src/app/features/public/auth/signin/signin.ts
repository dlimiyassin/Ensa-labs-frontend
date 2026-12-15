import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';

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

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal(false);

  readonly signinForm = this.formBuilder.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(4)]]
  });

  submit(): void {
    if (this.isSubmitting()) {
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
              : status === 429
                ? 'Trop de tentatives de connexion depuis cette adresse. Réessayez dans 15 minutes.'
                : 'Identifiants incorrects ou compte indisponible. Après 5 échecs en 15 minutes, la connexion est bloquée pendant 15 minutes.'
          );
        }
      });
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }
}
