export type UserStatus = 'ACTIF' | 'EN_ATTENTE' | 'BLOQUE';
/** ARTICLE: journal article · BOOK: book · CHAPTER_CONFERENCE: book chapter or conference paper. */
export type PublicationType = 'ARTICLE' | 'BOOK' | 'CHAPTER_CONFERENCE';
export type ThesisStatus = 'ONGOING' | 'DEFENDED';
export type ScientificEventType = 'CONFERENCE' | 'SEMINAR' | 'WORKSHOP' | 'DOCTORAL_DAY';
export type FormationType = 'FORMATION_CONTINUE' | 'FORMATION_INITIALE' | 'ATELIER';
export type FormationLevel = 'LICENCE' | 'MASTER' | 'CYCLE_INGENIEUR' | 'DOCTORAT' | 'AUTRE';
/** Review state: only VALIDATED records are shown on the public website. */
export type PublicationStatus = 'PENDING' | 'VALIDATED' | 'REJECTED';
export type MemberGrade = 'PES' | 'MCA' | 'MCH' | 'PA' | 'DOCTORANT' | 'ADMINISTRATIF' | 'OTHER';
export type AssociationType = 'PERMANENT' | 'ASSOCIATED' | 'DOCTORANT' | 'ADMINISTRATIF';
export type RoleInLab = 'DIRECTEUR' | 'DIRECTEUR_ADJOINT' | 'MEMBER';
export type CompetenceType = 'SCIENTIFIC' | 'TECHNOLOGICAL' | 'SECTORIAL' | 'INNOVATION';
export type EquipmentCategory = 'LAB' | 'UNIVERSITY' | 'SHARED' | 'IT';
export type CollaborationScope = 'REGIONAL' | 'NATIONAL' | 'INTERNATIONAL';
export type CollaborationType = 'ACADEMIC' | 'INDUSTRIAL';

/** Authorization roles, as stored by the backend (Spring "ROLE_" prefix). */
export type AppRole = 'ROLE_SUPER_ADMIN' | 'ROLE_LAB_DIRECTOR' | 'ROLE_TEAM_LEADER' | 'ROLE_RESEARCHER' | 'ROLE_DOCTORANT';

export interface UserDTO {
  id?: string;
  username?: string;
  cin?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  enabled?: boolean;
  status?: UserStatus;
  roleIds?: string[];
  /** Lab member linked to the account (gives the lab / team scope). */
  memberId?: string | null;
  /** Read-only, ISO instant. */
  lastLogin?: string;
  /** Write-only, optional. */
  password?: string;
}

/** The authenticated account (GET /api/account/me). */
export interface CurrentUserDTO {
  id: string;
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  roles: AppRole[];
  memberId?: string;
  labAcronym?: string;
  ledEquipeIds: string[];
  image?: string;
}

export interface DashboardStatsDTO {
  labAcronym?: string;
  labs: number;
  members: number;
  equipes: number;
  articles: number;
  books: number;
  chapters: number;
  thesesOngoing: number;
  thesesDefended: number;
  events: number;
  formations: number;
  collaborations: number;
  equipments: number;
  competences: number;
  /** Publications waiting for the caller's approval. */
  pendingReviews: number;
}

export interface PasswordChangeDTO {
  currentPassword: string;
  newPassword: string;
}

export interface RoleDto {
  id?: string;
  name?: string;
}

export interface PublicationDTO {
  id?: string;
  title?: string;
  type?: PublicationType;
  publicationYear?: number;
  authors?: string[];
  /** Same order as authors. External authors have no member ID. */
  authorMemberIds?: (string | null)[];
  // ----- article -----
  journal?: string;
  issue?: string;
  volume?: string;
  // ----- book -----
  publisher?: string;
  pageCount?: number | null;
  isbn?: string;
  // ----- chapter / conference: title of the book or of the conference -----
  containerTitle?: string;
  // ----- article and chapter / conference -----
  pageStart?: string;
  pageEnd?: string;
  doi?: string;
  labAcronym?: string;
  equipeId?: string | null;
  /** Username of the creator, read-only. */
  createdBy?: string;
  // ----- review state, read-only, only returned by the dashboard endpoints -----
  status?: PublicationStatus;
  reviewComment?: string;
  createdByName?: string;
  validatedBy?: string;
  validatedAt?: string;
  submittedAt?: string;
  /** Whether the signed-in user may approve or reject this record. */
  canReview?: boolean;
}

export interface ThesisDTO {
  id?: string;
  /** Doctoral student ("doctorant"). */
  author?: string;
  /** Subject ("sujet"). */
  title?: string;
  status?: ThesisStatus;
  registrationYear?: number | null;
  /** Only for a defended thesis. */
  defenseDate?: string | null;
  /** Supervisor ("encadrant"). */
  supervisor?: string;
  /** Co-supervisor ("co-encadrant"), in addition to the main supervisor. */
  coSupervisor?: string;
  labAcronym?: string;
}

export interface ScientificEventDTO {
  id?: string;
  title?: string;
  type?: ScientificEventType;
  startDate?: string | null;
  endDate?: string | null;
  location?: string;
  organizers?: string;
  link?: string;
  description?: string;
  /** Poster or picture path relative to the backend upload directory. */
  image?: string | null;
  labAcronym?: string;
}

export interface FormationDTO {
  id?: string;
  title?: string;
  type?: FormationType;
  level?: FormationLevel | null;
  speciality?: string;
  /** Free text, e.g. "2 ans", "3 jours". */
  duration?: string;
  description?: string;
  /** Page with the full programme and registration. */
  link?: string;
  labAcronym?: string;
}

/** Scientific production of a lab (public page): validated publications, theses, events, formations. */
export interface ProductionDTO {
  labAcronym?: string;
  publications?: PublicationDTO[];
  theses?: ThesisDTO[];
  events?: ScientificEventDTO[];
  formations?: FormationDTO[];
}

export interface MemberDTO {
  id?: string;
  firstName?: string;
  lastName?: string;
  grade?: MemberGrade;
  speciality?: string;
  establishment?: string;
  /** Public contact address shown under the member. */
  email?: string;
  associationType?: AssociationType;
  roleInLab?: RoleInLab;
  /** For a doctoral student: the supervising member. */
  encadrantId?: string | null;
  /** That supervisor's name, read-only. */
  encadrantName?: string | null;
  /** Doctoral students supervised by this member, read-only. */
  doctorants?: string[];
  labAcronym?: string;
  userId?: string | null;
  /** Picture path relative to the backend upload directory. */
  image?: string | null;
}

export interface AxeRechercheDTO {
  id?: string;
  title?: string;
  labAcronym?: string | null;
  equipeId?: string | null;
}

export interface CompetenceDTO {
  id?: string;
  description?: string;
  type?: CompetenceType;
  labAcronym?: string;
}

export interface DepartmentDTO {
  id?: string;
  name?: string;
}

export interface ThematiqueRechercheDTO {
  id?: string;
  name?: string;
}

export interface EquipmentDTO {
  id?: string;
  name?: string;
  category?: EquipmentCategory;
  labAcronym?: string;
}

export interface TagDTO {
  id?: string;
  name?: string;
}

export interface EquipeDTO {
  id?: string;
  name?: string;
  labAcronym?: string;
  axesRecherche?: AxeRechercheDTO[];
  responsable?: MemberDTO | null;
  members?: MemberDTO[];
}

/** Lightweight lab for menus and the home page (GET /api/labs/summary). */
export interface LabSummaryDTO {
  id?: string;
  acronym?: string;
  titleFr?: string;
  titleEn?: string;
  shortTitle?: string;
  university?: string;
  program?: string;
  membersCount?: number;
  /** Titles of the research axes. */
  axes?: string[];
}

/** Social network pages of a lab: full addresses, empty when the lab has none. */
export interface SocialLinksDTO {
  facebook?: string | null;
  linkedin?: string | null;
  x?: string | null;
  youtube?: string | null;
  instagram?: string | null;
}

export interface LabDTO {
  id?: string;
  code?: string;
  titleFr?: string;
  titleEn?: string;
  /** Short name for menus ("Ingénierie et Innovation"). */
  shortTitle?: string;
  acronym?: string;
  university?: string;
  program?: string;
  accreditationStart?: string | null;
  accreditationEnd?: string | null;
  establishment?: string;
  email?: string;
  /** Presentation paragraph ("À propos"). */
  description?: string | null;
  /** Social network pages, each optional. */
  socialLinks?: SocialLinksDTO | null;
  directeur?: MemberDTO | null;
  directeurAdjoint?: MemberDTO | null;
  members?: MemberDTO[];
  /** Council: the two permanent teacher-researchers elected by their peers. */
  conseilEnseignants?: MemberDTO[];
  /** Council: the doctoral students' representative. */
  representantDoctorants?: MemberDTO | null;
  thematiquesRecherche?: ThematiqueRechercheDTO[];
  axesRecherche?: AxeRechercheDTO[];
  equipments?: EquipmentDTO[];
  competences?: CompetenceDTO[];
  department?: DepartmentDTO;
  equipes?: EquipeDTO[];
  tags?: TagDTO[];
}

export interface RoleCriteria {
  id?: string;
  name?: string;
}

export interface CollaborationDTO {
  id?: string;
  organization?: string;
  establishment?: string;
  theme?: string;
  nature?: string;
  scope?: CollaborationScope;
  type?: CollaborationType;
  labAcronym?: string;
  /** Partner logo path relative to the backend upload directory. */
  logo?: string | null;
}

export interface RegisterDto {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  cin?: string;
  phoneNumber?: string;
}

export interface RegisterResponse {
  userID?: string;
}

export interface LoginDto {
  username?: string;
  password?: string;
}

export interface JWTAuthResponse {
  accessToken?: string;
  refreshToken?: string;
  tokenType?: string;
  /** Access token lifetime in seconds. */
  expiresIn?: number;
  /** True until the user replaces an initial or administrator-set password. */
  mustChangePassword?: boolean;
}

/** Error body returned by the backend GlobalExceptionHandler. */
export interface ApiErrorDetails {
  message?: string;
  details?: string;
  errors?: Record<string, string>;
}
