import { Component, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthService, LOGIN_ROUTE } from '../../../../core/auth/auth.service';

const MIN_LENGTH = 8;

function samePasswords(group: AbstractControl): ValidationErrors | null {
  const { password, confirmation } = group.value as { password?: string; confirmation?: string };
  return password && confirmation && password !== confirmation ? { mismatch: true } : null;
}

/** Page opened from the e-mailed link: chooses the new password. */
@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: '../signin/signin.css'
})
export class ResetPassword implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  protected readonly loginRoute = LOGIN_ROUTE;
  protected readonly minLength = MIN_LENGTH;
  protected readonly token = signal<string | null>(null);
  protected readonly isSubmitting = signal(false);
  protected readonly done = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected readonly form = this.formBuilder.nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(MIN_LENGTH)]],
    confirmation: ['', [Validators.required]]
  }, { validators: samePasswords });

  ngOnInit(): void {
    this.token.set(this.route.snapshot.queryParamMap.get('token'));
    // The token is a secret: keep it out of the address bar and the browser history.
    if (this.token() && typeof window !== 'undefined') {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }

  submit(): void {
    const token = this.token();
    if (!token || this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.authService.confirmPasswordReset(token, this.form.getRawValue().password)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => this.done.set(true),
        error: (error: unknown) => {
          const response = error instanceof HttpErrorResponse ? error : null;
          const message = typeof response?.error?.message === 'string' ? response.error.message : null;
          this.errorMessage.set(response?.status === 400 && message
            ? message
            : 'Le mot de passe n’a pas pu être changé. Réessayez plus tard.');
        }
      });
  }

  togglePassword(): void {
    this.showPassword.update((value) => !value);
  }
}
