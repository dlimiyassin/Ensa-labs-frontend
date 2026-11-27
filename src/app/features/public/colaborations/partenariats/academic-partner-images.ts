const academicPartnerImages = new Map([
  ["FST Marrakech", 'fst-marrakech'],
  ["Ecole Mohammadia d'Ingenieurs", 'emi-rabat'],
  ["FS El Jadida", 'fs-el-jadida'],
  ["ENSA Kenitra", 'ensa-kenitra'],
  ["FSSM Marrakech", 'fssm-marrakech'],
  ["FS Agadir", 'fs-agadir'],
  ["FS Rabat", 'fs-rabat'],
  ["ENSA Khouribga", 'ensa-khouribga'],
  ["FST Béni Mellal", 'fst-beni-mellal'],
  ["FSO Oujda", 'fso-oujda'],
  ["FST Mohammadia", 'fst-mohammedia'],
  ["EST Fes", 'est-fes'],
  ["FMP Casablanca", 'fmp-casablanca'],
  ["Université Savoie Mont Blanc", 'usmb-polytech'],
  ["King Fahd University of Petroleum and Minerals", 'kfupm'],
  ["Istanbul University Cerrahpasa", 'istanbul-cerrahpasa'],
  ["École supérieure d’ingénieurs en agroalimentaire de Bretagne", 'esiab'],
  ["Université du Littoral-Côte d'Opale", 'ulco'],
  ["Université de Nantes", 'nantes'],
  ["Université Inonu", 'inonu'],
].map(([organization, image]) => [normalizeOrganization(organization), image] as const));

export function academicPartnerImage(organization: string | undefined): string | null {
  const image = organization && academicPartnerImages.get(normalizeOrganization(organization));
  return image ? `images/colabs/academic/${image}.webp` : null;
}

function normalizeOrganization(name: string): string {
  return name.normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
