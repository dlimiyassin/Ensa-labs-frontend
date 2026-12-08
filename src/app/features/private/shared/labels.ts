import {
  AppRole,
  AssociationType,
  CollaborationScope,
  CollaborationType,
  CompetenceType,
  EquipmentCategory,
  FormationLevel,
  FormationType,
  MemberGrade,
  PublicationStatus,
  PublicationType,
  RoleInLab,
  ScientificEventType,
  ThesisStatus,
  UserStatus
} from '../../../core/models/api.models';

export interface Option<T extends string = string> {
  readonly label: string;
  readonly value: T;
}

function options<T extends string>(labels: Record<T, string>): Option<T>[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

export const ROLE_LABELS: Record<AppRole, string> = {
  ROLE_SUPER_ADMIN: 'Super administrateur',
  ROLE_LAB_DIRECTOR: 'Directeur de laboratoire',
  ROLE_TEAM_LEADER: "Chef d'équipe",
  ROLE_RESEARCHER: 'Chercheur',
  ROLE_DOCTORANT: 'Doctorant'
};

export const GRADE_LABELS: Record<MemberGrade, string> = {
  PES: 'PES',
  MCA: 'MCA',
  MCH: 'MCH',
  PA: 'PA',
  DOCTORANT: 'Doctorant',
  ADMINISTRATIF: 'Administratif',
  OTHER: 'Autre'
};

export const ASSOCIATION_LABELS: Record<AssociationType, string> = {
  PERMANENT: 'Permanent',
  ASSOCIATED: 'Associé',
  DOCTORANT: 'Doctorant',
  ADMINISTRATIF: 'Administratif'
};

export const ROLE_IN_LAB_LABELS: Record<RoleInLab, string> = {
  DIRECTEUR: 'Directeur',
  DIRECTEUR_ADJOINT: 'Directeur adjoint',
  MEMBER: 'Membre'
};

export const PUBLICATION_TYPE_LABELS: Record<PublicationType, string> = {
  ARTICLE: 'Article',
  BOOK: 'Livre',
  CHAPTER_CONFERENCE: 'Chapitre / Conférence'
};

export const THESIS_STATUS_LABELS: Record<ThesisStatus, string> = {
  ONGOING: 'En cours',
  DEFENDED: 'Soutenue'
};

export const EVENT_TYPE_LABELS: Record<ScientificEventType, string> = {
  CONFERENCE: 'Conférence',
  SEMINAR: 'Séminaire',
  WORKSHOP: 'Workshop',
  DOCTORAL_DAY: 'Journée doctorale'
};

export const FORMATION_TYPE_LABELS: Record<FormationType, string> = {
  FORMATION_CONTINUE: 'Formation continue',
  FORMATION_INITIALE: 'Formation initiale',
  ATELIER: 'Atelier'
};

export const FORMATION_LEVEL_LABELS: Record<FormationLevel, string> = {
  LICENCE: 'Licence',
  MASTER: 'Master',
  CYCLE_INGENIEUR: "Cycle d'ingénieur",
  DOCTORAT: 'Doctorat',
  AUTRE: 'Autre'
};

export const PUBLICATION_STATUS_LABELS: Record<PublicationStatus, string> = {
  PENDING: 'En attente',
  VALIDATED: 'Validée',
  REJECTED: 'Rejetée'
};

export const PUBLICATION_STATUS_SEVERITY: Record<PublicationStatus, 'warn' | 'success' | 'danger'> = {
  PENDING: 'warn',
  VALIDATED: 'success',
  REJECTED: 'danger'
};

export const COMPETENCE_TYPE_LABELS: Record<CompetenceType, string> = {
  SCIENTIFIC: 'Scientifique et méthodologique',
  TECHNOLOGICAL: 'Savoir-faire technologique',
  SECTORIAL: 'Sectorielle',
  INNOVATION: 'Innovation et transfert'
};

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  LAB: 'Scientifique du laboratoire',
  UNIVERSITY: 'Dotation universitaire',
  SHARED: "Partagé (établissement / université)",
  IT: 'Informatique'
};

export const COLLABORATION_SCOPE_LABELS: Record<CollaborationScope, string> = {
  REGIONAL: 'Régional',
  NATIONAL: 'National',
  INTERNATIONAL: 'International'
};

export const COLLABORATION_TYPE_LABELS: Record<CollaborationType, string> = {
  ACADEMIC: 'Académique',
  INDUSTRIAL: 'Industriel'
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  ACTIF: 'Actif',
  EN_ATTENTE: 'En attente',
  BLOQUE: 'Bloqué'
};

export const GRADE_OPTIONS = options(GRADE_LABELS);
export const ASSOCIATION_OPTIONS = options(ASSOCIATION_LABELS);
export const ROLE_IN_LAB_OPTIONS = options(ROLE_IN_LAB_LABELS);
export const PUBLICATION_TYPE_OPTIONS = options(PUBLICATION_TYPE_LABELS);
export const THESIS_STATUS_OPTIONS = options(THESIS_STATUS_LABELS);
export const EVENT_TYPE_OPTIONS = options(EVENT_TYPE_LABELS);
export const FORMATION_TYPE_OPTIONS = options(FORMATION_TYPE_LABELS);
export const FORMATION_LEVEL_OPTIONS = options(FORMATION_LEVEL_LABELS);
export const COMPETENCE_TYPE_OPTIONS = options(COMPETENCE_TYPE_LABELS);
export const EQUIPMENT_CATEGORY_OPTIONS = options(EQUIPMENT_CATEGORY_LABELS);
export const COLLABORATION_SCOPE_OPTIONS = options(COLLABORATION_SCOPE_LABELS);
export const COLLABORATION_TYPE_OPTIONS = options(COLLABORATION_TYPE_LABELS);
export const USER_STATUS_OPTIONS = options(USER_STATUS_LABELS);
