import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../api-config';
import { ProductionDTO } from '../models/api.models';

/** Read-only: the backend computes a lab's production from its records. */
@Injectable({ providedIn: 'root' })
export class ProductionsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE_URL}/api/productions`;

  findByLabAcronym(labAcronym: string): Observable<ProductionDTO> {
    return this.http.get<ProductionDTO>(`${this.endpoint}/lab/${encodeURIComponent(labAcronym)}`);
  }
}
