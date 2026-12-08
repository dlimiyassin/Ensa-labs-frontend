import { Injectable } from '@angular/core';
import { ScientificEventDTO } from '../models/api.models';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class ScientificEventsService extends CrudService<ScientificEventDTO> {
  constructor() {
    super('scientific-events');
  }
}
