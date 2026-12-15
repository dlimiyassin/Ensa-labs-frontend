import { TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { PublicationDTO } from '../../../core/models/api.models';
import { EquipesService } from '../../../core/services/equipes.service';
import { MembersService } from '../../../core/services/members.service';
import { PublicationsService } from '../../../core/services/publications.service';
import { AdminScopeService } from '../shared/admin-scope.service';
import { PublicationsAdmin } from './publications-admin';

describe('PublicationsAdmin', () => {
  let page: PublicationsAdmin;
  let submitted: PublicationDTO | undefined;
  const author = { id: 'a', label: 'Ada Example', lab: 'A' };
  const remote = { id: 'b', label: 'Jo Example', lab: 'B' };

  beforeEach(() => {
    submitted = undefined;
    TestBed.configureTestingModule({
      imports: [PublicationsAdmin],
      providers: [
        ConfirmationService, MessageService,
        { provide: AuthService, useValue: {
          isSuperAdmin: () => false, isLabDirector: () => false, isTeamLeader: () => false,
          currentUser: () => ({ username: 'author' }), labAcronym: () => 'A'
        } },
        { provide: AdminScopeService, useValue: { defaultLab: () => 'A', currentLab: () => 'A', canWrite: () => true } },
        { provide: MembersService, useValue: { findAll: () => of([
          { id: 'a', firstName: 'Ada', lastName: 'Example', labAcronym: 'A' },
          { id: 'b', firstName: 'Jo', lastName: 'Example', labAcronym: 'B' }
        ]) } },
        { provide: EquipesService, useValue: { findAll: () => of([{ id: 'other', labAcronym: 'B' }]) } },
        { provide: PublicationsService, useValue: {
          findForManagement: () => of([{ id: 'shared', labAcronym: 'B' }]),
          findDuplicates: () => of([]),
          create: (payload: PublicationDTO) => { submitted = payload; return of(payload); }
        } }
      ]
    });
    page = TestBed.createComponent(PublicationsAdmin).componentInstance;
    page['openCreate']();
    page['form'].patchValue({ title: 'Title', journal: 'Journal', authors: [author] });
  });

  it('requires common fields and validates the support for each type', () => {
    const form = page['form'];
    expect(form.valid).toBe(true);
    for (const patch of [{ title: '   ' }, { publicationYear: null }, { publicationYear: 1899 },
      { journal: '  ' }, { equipeId: 'other' }, { authors: ['Ada Example'] }, { authors: [remote] }]) {
      const original = form.getRawValue();
      form.patchValue(patch);
      expect(form.invalid).toBe(true);
      form.patchValue(original);
    }
    form.patchValue({ type: 'CHAPTER_CONFERENCE' });
    expect(form.invalid).toBe(true);
    form.patchValue({ containerTitle: 'Conference' });
    expect(form.valid).toBe(true);
    form.patchValue({ pageStart: '15', pageEnd: '14' });
    expect(form.invalid).toBe(true);
    form.patchValue({ type: 'BOOK', journal: '', containerTitle: '' });
    expect(form.valid).toBe(true);
    form.patchValue({ pageCount: 0 });
    expect(form.invalid).toBe(true);
  });

  it('blocks malformed and duplicate DOIs but permits the same DOI on edit', () => {
    const form = page['form'];
    form.patchValue({ doi: 'not a DOI' });
    expect(form.invalid).toBe(true);
    form.patchValue({ doi: 'https://doi.org/10.1234/Abc' });
    expect(form.valid).toBe(true);
    page['duplicates'].set([{ id: 'p', doi: 'doi:10.1234/abc' }]);
    page['save']();
    expect(submitted).toBeUndefined();
    page['editingId'].set('p');
    expect(page['duplicateDoi']()).toBe(false);
  });

  it('preserves author order and membership when adding, editing and removing rows', () => {
    page['addAuthor'](' External Author ');
    page['addAuthor'](remote);
    page['save']();
    expect(submitted?.authors).toEqual(['Ada Example', 'External Author', 'Jo Example']);
    expect(submitted?.authorMemberIds).toEqual(['a', null, 'b']);
    expect(page['visible']().map((p) => p.id)).toEqual(['shared']);
    page['openEdit'](submitted!);
    page['authors'].removeAt(1);
    page['save']();
    expect(submitted?.authorMemberIds).toEqual(['a', 'b']);
    page['openCreate']();
    expect(page['authors'].length).toBe(1);
    expect(page['form'].invalid).toBe(true);
  });
});
