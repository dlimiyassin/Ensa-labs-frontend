import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-enhanced-member-card',
  standalone: true,
  templateUrl: './enhanced-member-card.html',
  styleUrl: './enhanced-member-card.css'
})
export class EnhancedMemberCardComponent {
  readonly name = input.required<string>();
  readonly grade = input('');
  readonly speciality = input('');
  /** Public contact address, shown under the speciality. */
  readonly email = input('');
  readonly role = input('');
  readonly avatar = input('images/members/member.png');
  /** Adds a profile button that emits {@link open}. */
  readonly interactive = input(false);

  readonly open = output<void>();

  protected hasLeadershipRole(): boolean {
    const normalizedRole = this.role().trim().toLowerCase();
    return normalizedRole === 'directeur' || normalizedRole === 'directeur adjoint' || normalizedRole === 'responsable';
  }

}
