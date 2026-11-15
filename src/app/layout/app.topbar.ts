import { Component } from '@angular/core';

@Component({
    standalone: true,
    selector: 'app-topbar',
    template: `
        <div class="topbar-ticker">
            <div class="ticker-track">
                @for (i of items; track $index) {
                    <span>{{ text }}</span>
                }
            </div>
        </div>
    `
})
export class AppTopbar {
    text = "Les inscriptions administratives en formation doctorale sont prolongées jusqu’au mercredi 28 octobre 2026.";
    items = Array(5);
}