import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { RouterModule } from '@angular/router';

interface HeroSlide {
  readonly image: string;
  readonly alt: string;
  readonly title: string;
  readonly ctaLabel: string;
  readonly ctaRoute: string;
}

@Component({
  selector: 'app-hero-carousel',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './hero-carousel.html',
  styleUrl: './hero-carousel.css'
})
export class HeroCarouselComponent implements OnInit, OnDestroy {
  /** Photos taken in the ENSA labs (public/images/home, max 1920px wide). */
  readonly slides: readonly HeroSlide[] = [
    {
      image: 'images/home/lab-workbench.jpg',
      alt: '\u00c9tabli de laboratoire avec \u00e9crans, unit\u00e9s centrales et composants \u00e9lectroniques',
      title: 'Recherche & ing\u00e9nierie d\u2019excellence',
      ctaLabel: 'Explorer les laboratoires',
      ctaRoute: '/laboratoires/LRSTA'
    },
    {
      image: 'images/home/lab-computer-room.jpg',
      alt: 'Salle informatique \u00e9quip\u00e9e de postes de travail',
      title: 'Des plateformes \u00e9quip\u00e9es pour l\u2019exp\u00e9rimentation',
      ctaLabel: 'Voir les \u00e9quipements',
      ctaRoute: '/ressources/equipements'
    }
  ];

  readonly currentIndex = signal(0);
  readonly isPaused = signal(false);

  readonly currentSlide = computed(() => this.slides[this.currentIndex()]);
  readonly titleWords = computed(() => this.currentSlide().title.split(/\s+/));

  /** Total visible duration of each slide in ms. */
  readonly autoPlayInterval = 6500;

  private autoPlayTimer: ReturnType<typeof setTimeout> | null = null;
  private reducedMotion = false;

  /** Wall-clock timestamp at which the current countdown segment started. */
  private cycleStartedAt: number | null = null;
  /** Ms already consumed in the current slide's cycle before the last pause. */
  private consumedMs = 0;

  ngOnInit(): void {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!this.reducedMotion) {
      this.scheduleNext(this.autoPlayInterval);
    }
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  next(): void {
    const target = (this.currentIndex() + 1) % this.slides.length;
    this.navigateTo(target);
  }

  previous(): void {
    const target = (this.currentIndex() - 1 + this.slides.length) % this.slides.length;
    this.navigateTo(target);
  }

  goTo(index: number): void {
    if (index === this.currentIndex() || index < 0 || index >= this.slides.length) {
      return;
    }
    this.navigateTo(index);
  }

  pauseAutoPlay(): void {
    if (this.isPaused() || this.reducedMotion) return;
    this.isPaused.set(true);

    // Snapshot elapsed time so resume can schedule only what's left.
    if (this.cycleStartedAt !== null) {
      this.consumedMs += performance.now() - this.cycleStartedAt;
      this.cycleStartedAt = null;
    }
    this.clearTimer();
  }

  resumeAutoPlay(): void {
    if (!this.isPaused() || this.reducedMotion) return;
    this.isPaused.set(false);

    const remaining = Math.max(0, this.autoPlayInterval - this.consumedMs);
    this.scheduleNext(remaining);
  }

  private navigateTo(index: number): void {
    this.currentIndex.set(index);

    // New slide — reset the progress state entirely.
    this.consumedMs = 0;

    if (!this.reducedMotion && !this.isPaused()) {
      this.clearTimer();
      this.scheduleNext(this.autoPlayInterval);
    }
  }

  private scheduleNext(delay: number): void {
    this.cycleStartedAt = performance.now();
    this.autoPlayTimer = setTimeout(() => {
      this.autoPlayTimer = null;
      this.cycleStartedAt = null;
      this.consumedMs = 0;
      this.next();
    }, delay);
  }

  private clearTimer(): void {
    if (this.autoPlayTimer !== null) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }
}
