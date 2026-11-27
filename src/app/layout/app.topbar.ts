import { Component, input } from '@angular/core';

@Component({
    standalone: true,
    selector: 'app-topbar',
    template: `
        <div class="topbar-ticker">
            <div class="ticker-track">
                @for (i of items; track $index) {
                    <span [attr.aria-hidden]="$index > 0 ? 'true' : null">{{ text() }}</span>
                }
            </div>
        </div>
    `
})
export class AppTopbar {
    readonly text = input.required<string>();
    protected readonly items = Array(5);
}
