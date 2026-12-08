import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AnimateDirective } from '../shared/animations/animate.directive';
import { LayoutViewportService } from './service/layout-viewport.service';
import { LabDirectoryService } from '../core/services/lab-directory.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterModule, AnimateDirective],
  styles: [],
  template: `
    <nav
      class="layout-navbar"
      [class.is-on-hero]="isHeroMergedRoute()"
      [class.is-transparent]="isNavbarTransparent()"
      [class.is-solid]="isNavbarSolid()"
    >
      <button type="button" class="mobile-toggle" aria-label="Menu de navigation"
              aria-controls="public-nav-menu" [attr.aria-expanded]="isMobileOpen()"
              (click)="toggleMenu()">
        <i class="pi pi-bars" aria-hidden="true"></i>
      </button>

      <a
        class="layout-navbar-logo-container"
        routerLink="/"
        (click)="closeMenus()"
        appAnimate="zoomIn"
        [appAnimateDuration]="2000"
        [appAnimateDelay]="200"
      >
        <img src="images/logo.png" alt="Logo" class="logo-img" />
      </a>

      <div id="public-nav-menu" class="nav-menu" [class.open]="isMobileOpen()">
        @for (item of navItems(); track item.title) {
          @let expanded = expandedMobileItem() === item.title;
          @let desktopExpanded = openDesktopItem() === item.title;
          @let dropdownId = 'public-nav-dropdown-' + $index;
          @if (item.route && item.sections.length === 0) {
            <!-- Direct link: no menu, one click (the two copies are the desktop and mobile styles). -->
            <div class="nav-item">
              <a class="nav-link desktop-nav-link" [routerLink]="item.route" [class.active]="isItemActive(item)" (click)="closeMenus()">
                <span class="nav-title">{{ item.title }}</span>
              </a>
              <a class="nav-link mobile-nav-link" [routerLink]="item.route" [class.active]="isItemActive(item)" (click)="closeMenus()">
                <span>{{ item.title }}</span>
              </a>
            </div>
          } @else {
          <div class="nav-item" [class.is-expanded]="expanded" [class.is-desktop-expanded]="desktopExpanded"
               (pointerenter)="hoverDesktopItem($event, item.title)"
               (pointerleave)="leaveDesktopItem(item.title)"
               (focusout)="onItemFocusOut($event, item.title)"
               (keydown.escape)="closeDesktopFromKeyboard($event, desktopButton, item.title)">
            <button #desktopButton type="button" class="nav-link desktop-nav-link"
                    [class.active]="isItemActive(item)" [attr.aria-expanded]="desktopExpanded"
                    [attr.aria-controls]="dropdownId" (click)="toggleDesktopItem(item.title)">
              <span class="nav-title">{{ item.title }}</span>
              <span class="chevron" aria-hidden="true">
                <i class="pi pi-chevron-down text-xs!"></i>
              </span>
            </button>

            <button type="button" class="nav-link mobile-nav-link" [class.active]="isItemActive(item)"
                    [attr.aria-expanded]="expanded" [attr.aria-controls]="dropdownId"
                    (click)="toggleMobileItem(item.title)">
              <span>{{ item.title }}</span>
              <span class="chevron" aria-hidden="true">
                <i class="pi pi-chevron-down text-xs!"></i>
              </span>
            </button>

            <div class="dropdown" [id]="dropdownId">
              @for (section of item.sections; track section.label) {
                @if (section.links) {
                  @for (link of section.links; track link.label) {
                    <a [routerLink]="link.route" [fragment]="link.fragment"
                       [style.fontWeight]="link.bold ? '500' : 'normal'" (click)="closeMenus()">
                      {{ link.label }}
                    </a>
                  }
                }

                @if (section.subLabel) {
                  <div class="dropdown-label">
                    {{ section.subLabel }}
                  </div>
                }

                @if (section.subLinks) {
                  <div class="dropdown-sub">
                    @for (link of section.subLinks; track link.label) {
                      <a [routerLink]="link.route" [fragment]="link.fragment" (click)="closeMenus()">
                        {{ link.label }}
                      </a>
                    }
                  </div>
                }
              }
            </div>
          </div>
          }
        }
      </div>

      <!-- <div class="flex flex-row items-center gap-2">
        <button class="cursor-pointer rounded py-2 px-4 hover:bg-gray-200" title="login" routerLink="private-backdoor-7">
          Admin
        </button>
      </div> -->
    </nav>
  `
})
export class AppNavbar {
  protected readonly isMobileOpen = signal(false);
  protected readonly expandedMobileItem = signal<string | null>(null);
  private readonly hoveredDesktopItem = signal<string | null>(null);
  private readonly expandedDesktopItem = signal<string | null>(null);
  protected readonly openDesktopItem = computed(() => this.expandedDesktopItem() ?? this.hoveredDesktopItem());

  private readonly router = inject(Router);
  private readonly layoutViewport = inject(LayoutViewportService);
  private readonly labDirectory = inject(LabDirectoryService);

  protected readonly isHeroMergedRoute = this.layoutViewport.isHeroMergedRoute;
  protected readonly isNavbarTransparent = this.layoutViewport.isNavbarTransparent;
  protected readonly isNavbarSolid = this.layoutViewport.isNavbarSolid;

  isItemActive(item: NavItem): boolean {
    if (item.activePrefix && this.router.url.startsWith(item.activePrefix)) {
      return true;
    }

    const routes = item.sections.flatMap((section) => [
      ...(section.links ?? []),
      ...(section.subLinks ?? [])
    ]);

    return routes.some(
      (link) =>
        !!link.route &&
        this.router.isActive(link.route, {
          paths: 'subset',
          queryParams: 'ignored',
          matrixParams: 'ignored',
          fragment: 'ignored'
        })
    );
  }

  protected toggleMenu(): void {
    if (this.isMobileOpen()) {
      this.closeMobileMenu();
    } else {
      this.isMobileOpen.set(true);
    }
  }

  protected toggleMobileItem(title: string): void {
    this.expandedMobileItem.update((expanded) => expanded === title ? null : title);
  }

  protected closeMenus(): void {
    this.closeMobileMenu();
    this.expandedDesktopItem.set(null);
    this.hoveredDesktopItem.set(null);
  }

  protected hoverDesktopItem(event: PointerEvent, title: string): void {
    if (event.pointerType === 'mouse') {
      this.hoveredDesktopItem.set(title);
    }
  }

  protected leaveDesktopItem(title: string): void {
    if (this.hoveredDesktopItem() === title) this.hoveredDesktopItem.set(null);
  }

  protected toggleDesktopItem(title: string): void {
    this.leaveDesktopItem(title);
    this.expandedDesktopItem.update((item) => item === title ? null : title);
  }

  protected onItemFocusOut(event: FocusEvent, title: string): void {
    const item = event.currentTarget as HTMLElement;
    if (!item.contains(event.relatedTarget as Node | null) && this.expandedDesktopItem() === title) {
      this.expandedDesktopItem.set(null);
    }
  }

  protected closeDesktopFromKeyboard(event: Event, button: HTMLButtonElement, title: string): void {
    if (this.openDesktopItem() !== title || !button.getClientRects().length) return;
    event.preventDefault();
    this.leaveDesktopItem(title);
    this.expandedDesktopItem.set(null);
    button.focus();
  }

  private closeMobileMenu(): void {
    this.isMobileOpen.set(false);
    this.expandedMobileItem.set(null);
  }

  /** One entry per lab with the parts of its page; a short status line while the list is loading or unavailable. */
  private labSections(): NavSection[] {
    const labs = this.labDirectory.labs();
    if (labs.length > 0) {
      return labs.map((lab) => {
        const route = `/laboratoires/${lab.acronym}`;
        return {
          label: lab.acronym,
          subLabel: lab.shortTitle ? `${lab.acronym} — ${lab.shortTitle}` : lab.acronym,
          subLinks: [
            { label: 'Présentation', route },
            { label: 'Conseil du laboratoire', route, fragment: 'direction' },
            { label: 'Membres', route, fragment: 'membres' },
            { label: 'Équipes', route, fragment: 'equipes' },
            { label: 'Axes', route, fragment: 'axes' }
          ]
        };
      });
    }
    const status = this.labDirectory.loaded() ? 'Aucun laboratoire disponible' : 'Chargement…';
    return [{ label: 'status', subLabel: status }];
  }

  /** Lab entries come from the backend, so a new lab appears without code changes. */
  protected readonly navItems = computed<NavItem[]>(() => [
    {
      title: 'LABORATOIRES',
      activePrefix: '/laboratoires',
      sections: this.labSections()
    },
    ...this.staticNavItems
  ]);

  private readonly staticNavItems: NavItem[] = [
    {
      title: 'PUBLICATIONS',
      activePrefix: '/publications',
      sections: [
        {
          label: 'Publications',
          links: [
            { label: 'Livres', route: '/publications', fragment: 'livres' },
            { label: 'Chapitres / Conférences', route: '/publications', fragment: 'chapitres' },
            { label: 'Articles scientifiques', route: '/publications', fragment: 'articles' }
          ]
        }
      ]
    },
    { title: 'ÉVÉNEMENTS', route: '/evenements', activePrefix: '/evenements', sections: [] },
    { title: 'FORMATIONS', route: '/formations', activePrefix: '/formations', sections: [] },
    {
      title: 'RESSOURCES',
      sections: [
        {
          label: 'Partenariats',
          subLabel: 'Partenariats',
          subLinks: [
            { label: 'De recherche', route: '/partenariats' },
            { label: 'Industriels', route: '/partenariats/industriels' }
          ]
        },
        {
          label: 'Moyens',
          subLabel: 'Moyens',
          subLinks: [
            { label: 'Équipements', route: '/ressources/equipements' },
            { label: 'Compétences', route: '/ressources/competences' }
          ]
        }
      ]
    }
  ];
}


interface NavItem {
  title: string;
  /** Highlights the entry for every URL starting with this prefix. */
  activePrefix?: string;
  route?: string;
  sections: NavSection[];
}

interface NavSection {
  label: string;
  links?: NavLink[];
  subLabel?: string;
  subLinks?: NavLink[];
}

interface NavLink {
  label?: string;
  route?: string;
  fragment?: string;
  bold?: boolean;
}
