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

/** Web page of the publication, only when it is a real http(s) address. */
export function publicationLink(publication: PublicationDTO): string | null {
  const link = publication.link?.trim();
  return link && WEB_ADDRESS.test(link) ? link : null;
}
