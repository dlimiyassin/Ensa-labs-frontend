import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api-config';
import { PublicationDTO } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class PublicationsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE_URL}/api/publications`;

  findAll(): Observable<PublicationDTO[]> {
    return this.http.get<PublicationDTO[]>(this.endpoint);
  }

  findById(id: string): Observable<PublicationDTO> {
    return this.http.get<PublicationDTO>(`${this.endpoint}/${id}`);
  }

  findByLabAcronym(labAcronym: string): Observable<PublicationDTO[]> {
    return this.http.get<PublicationDTO[]>(`${this.endpoint}/lab/${labAcronym}`);
  }

  /** Dashboard list: every record the user may see, with its review state. */
  findForManagement(): Observable<PublicationDTO[]> {
    return this.http.get<PublicationDTO[]>(`${this.endpoint}/manage`);
  }

  /** Possible duplicates: same DOI, or same title and year. */
  findDuplicates(query: { doi?: string; title?: string; year?: number | null; excludeId?: string | null }): Observable<PublicationDTO[]> {
    let params = new HttpParams();
    if (query.doi) params = params.set('doi', query.doi);
    if (query.title) params = params.set('title', query.title);
    if (query.year) params = params.set('year', query.year);
    if (query.excludeId) params = params.set('excludeId', query.excludeId);
    return this.http.get<PublicationDTO[]>(`${this.endpoint}/duplicates`, { params });
  }

  validate(id: string, comment?: string): Observable<PublicationDTO> {
    return this.http.post<PublicationDTO>(`${this.endpoint}/${id}/validate`, { comment: comment || null });
  }

  reject(id: string, comment: string): Observable<PublicationDTO> {
    return this.http.post<PublicationDTO>(`${this.endpoint}/${id}/reject`, { comment });
  }

  create(payload: PublicationDTO): Observable<PublicationDTO> {
    return this.http.post<PublicationDTO>(this.endpoint, payload);
  }

  update(id: string, payload: PublicationDTO): Observable<PublicationDTO> {
    return this.http.put<PublicationDTO>(`${this.endpoint}/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
