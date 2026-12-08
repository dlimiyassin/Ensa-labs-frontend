import { Injectable } from '@angular/core';
import { FormationDTO } from '../models/api.models';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class FormationsService extends CrudService<FormationDTO> {
  constructor() {
    super('formations');
  }
}
