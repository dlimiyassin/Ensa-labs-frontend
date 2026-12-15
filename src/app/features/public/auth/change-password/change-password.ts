import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService, PRIVATE_HOME } from '../../../../core/auth/auth.service';

const MIN_LENGTH = 8;

function samePasswords(group: AbstractControl): ValidationErrors | null {
  const { password, confirmation } = group.value as { password?: string; confirmation?: string };
  return password && confirmation && password !== confirmation ? { mismatch: true } : null;
}

/**
 * First login with an initial password (CIN, default or set by an administrator): the user must
 * choose a personal password before the dashboard opens.
 */
@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule],
  templateUrl: './change-password.html',
  styleUrl: '../signin/signin.css'
})
export class ChangePassword {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly minLength = MIN_LENGTH;
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showPassword = signal(false);
  protected readonly displayName = this.authService.displayName;

  protected readonly form = this.formBuilder.nonNullable.group({
    currentPassword: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(MIN_LENGTH)]],
    confirmation: ['', [Validators.required]]
  }, { validators: samePasswords });

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }
    const { currentPassword, password } = this.form.getRawValue();
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.authService.changePassword({ currentPassword, newPassword: password })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => void this.router.navigateByUrl(PRIVATE_HOME),
        error: (error: unknown) => {
          const response = error instanceof HttpErrorResponse ? error : null;
          const message = typeof response?.error?.message === 'string' ? response.error.message : null;
          if (response?.status === 400 && message === 'Current password is incorrect') {
            this.errorMessage.set('Le mot de passe actuel est incorrect.');
          } else {
            this.errorMessage.set(response?.status === 400 && message
              ? message
              : 'Le mot de passe n’a pas pu être changé. Réessayez plus tard.');
          }
        }
      });
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  logout(): void {
    this.authService.logout();
  }
}
