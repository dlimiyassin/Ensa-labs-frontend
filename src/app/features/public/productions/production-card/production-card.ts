import { Component, computed, input } from '@angular/core';
import { formatDate } from '@angular/common';
import { RouterLink } from '@angular/router';

import { FormationDTO, PublicationDTO, ScientificEventDTO, ThesisDTO } from '../../../../core/models/api.models';
import { doiLabel, doiUrl, publicationSupport } from '../../../../core/utils/publication-links';
import { EVENT_TYPE_LABELS, FORMATION_LEVEL_LABELS, FORMATION_TYPE_LABELS, PUBLICATION_TYPE_LABELS } from '../../../private/shared/labels';

type Entry = { publication: PublicationDTO } | { event: ScientificEventDTO }
  | { formation: FormationDTO } | { thesis: ThesisDTO };

interface CardContent {
  year?: number | string | null;
  category?: string;
  subtitle?: string;
  meta?: string;
  heading?: string;
  detailsLabel?: string;
  details?: string;
  description?: string;
  url?: string | null;
  reference?: string | null;
  action?: string;
}

@Component({
  selector: 'app-production-card',
  imports: [RouterLink],
  templateUrl: './production-card.html',
  styleUrl: './production-card.css'
})
export class ProductionCard {
  readonly entry = input.required<Entry>();
  readonly preview = input(false);

  protected readonly content = computed<CardContent>(() => {
    const entry = this.entry();
    if ('publication' in entry) {
      const p = entry.publication;
      const authors = p.authors?.filter(Boolean) ?? [];
      return {
        year: p.publicationYear,
        category: p.type && PUBLICATION_TYPE_LABELS[p.type],
        meta: publicationSupport(p) || p.journal || p.containerTitle || p.publisher,
        heading: p.title?.trim() || 'Sans titre',
        detailsLabel: authors.length === 1 ? 'Auteur' : 'Auteurs (' + authors.length + ')',
        details: authors.join(', '),
        url: doiUrl(p.doi),
        reference: doiLabel(p.doi),
        action: 'Lire la publication'
      };
    }
    if ('event' in entry) {
      const e = entry.event;
      const end = e.endDate !== e.startDate ? e.endDate : null;
      return {
        year: e.startDate?.slice(0, 4),
        category: e.type && EVENT_TYPE_LABELS[e.type],
        subtitle: [e.startDate, end].map(date => this.format(date)).filter(Boolean).join(' – '),
        meta: e.location, heading: e.title, detailsLabel: 'Organisation', details: e.organizers,
        description: e.description, url: e.link?.trim(), action: 'Site de l’événement'
      };
    }
    if ('formation' in entry) {
      const f = entry.formation;
      return {
        category: f.type && FORMATION_TYPE_LABELS[f.type],
        subtitle: f.level && FORMATION_LEVEL_LABELS[f.level] || undefined,
        meta: [f.speciality, f.duration].filter(Boolean).join(' · '),
        heading: f.title, description: f.description,
        url: f.link?.trim(), action: 'Programme et préinscription'
      };
    }
    const t = entry.thesis;
    const defended = t.status === 'DEFENDED';
    const date = this.format(t.defenseDate);
    return {
      year: defended ? t.defenseDate?.slice(0, 4) : t.registrationYear,
      category: defended ? 'Thèse soutenue' : 'Thèse en cours',
      subtitle: defended ? date : (t.registrationYear ? 'Inscription' : ''),
      meta: t.author, heading: t.title,
      detailsLabel: 'Encadrement',
      details: [t.supervisor && 'Encadrant : ' + t.supervisor, t.coSupervisor && 'Co-encadrant : ' + t.coSupervisor]
        .filter(Boolean).join(' · ')
    };
  });

  private format(date?: string | null): string {
    return date ? formatDate(date, 'dd/MM/yyyy', 'en-US') : '';
  }
}
