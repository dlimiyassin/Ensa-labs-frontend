import { PublicationDTO } from '../models/api.models';

const WEB_ADDRESS = /^https?:\/\/\S+$/i;
const DOI_PATTERN = /10\.\d{4,9}\/\S+/;

/**
 * Resolver URL of a DOI. The DOI field is sometimes filled with a full web address
 * (https://doi.org/... or the publisher's page): that address is used as is.
 */
export function doiUrl(doi: string | null | undefined): string | null {
  const value = doi?.trim();
  if (!value) return null;
  if (WEB_ADDRESS.test(value)) return value;
  const match = DOI_PATTERN.exec(value);
  return match ? `https://doi.org/${match[0]}` : null;
}

/** The DOI as people quote it ("10.xxxx/..."), or null when the field holds no DOI. */
export function doiLabel(doi: string | null | undefined): string | null {
  const match = DOI_PATTERN.exec(doi?.trim() ?? '');
  return match ? match[0] : null;
}

/** "pp. 12–20", "p. 12" or "" from a page range. */
export function pageRange(start?: string | null, end?: string | null): string {
  const from = start?.trim();
  const to = end?.trim();
  if (from && to) return `pp. ${from}–${to}`;
  if (from || to) return `p. ${from || to}`;
  return '';
}

/**
 * Where a publication appeared, in the usual citation form of its type:
 * article "Journal, vol. 12, n° 3, pp. 10–20" · book "Publisher, 240 p., ISBN …" ·
 * chapter / conference "In : Book or conference, pp. 45–58".
 */
export function publicationSupport(publication: PublicationDTO): string {
  const parts: string[] = [];
  switch (publication.type) {
    case 'ARTICLE':
      if (publication.journal) parts.push(publication.journal);
      if (publication.volume) parts.push(`vol. ${publication.volume}`);
      if (publication.issue) parts.push(`n° ${publication.issue}`);
      break;
    case 'BOOK':
      if (publication.publisher) parts.push(publication.publisher);
      if (publication.pageCount) parts.push(`${publication.pageCount} p.`);
      if (publication.isbn) parts.push(`ISBN ${publication.isbn}`);
      break;
    case 'CHAPTER_CONFERENCE':
      if (publication.containerTitle) parts.push(`In : ${publication.containerTitle}`);
      break;
  }
  if (publication.type !== 'BOOK') {
    const pages = pageRange(publication.pageStart, publication.pageEnd);
    if (pages) parts.push(pages);
  }
  return parts.join(', ');
}
