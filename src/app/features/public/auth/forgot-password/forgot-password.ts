import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthService, LOGIN_ROUTE } from '../../../../core/auth/auth.service';

/** "Mot de passe oublié" page: sends a reset link to the address of the account. */
@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: '../signin/signin.css'
})
export class ForgotPassword {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  protected readonly loginRoute = LOGIN_ROUTE;
  protected readonly isSubmitting = signal(false);
  protected readonly sent = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]]
  });

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.authService.requestPasswordReset(this.form.getRawValue().email.trim())
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => this.sent.set(true),
        error: (error: unknown) => {
          const status = error instanceof HttpErrorResponse ? error.status : -1;
          this.errorMessage.set(
            status === 429 ? 'Trop de demandes. Réessayez dans une heure.'
              : status === 0 ? 'Serveur injoignable. Réessayez plus tard.'
                : 'La demande n’a pas pu être envoyée. Réessayez plus tard.'
          );
        }
      });
  }
}
