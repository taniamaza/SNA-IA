import { ChangeDetectionStrategy, Component } from '@angular/core';

import { DocumentsRecordsPageComponent } from '../../../../../shared/components/documents-records-page/documents-records-page.component';
import { ACONDICIONAMIENTO_DOCUMENTS_CONFIG } from '../../config/acondicionamiento-bienes-documents.config';

/** «Documentos y registros» de Acondicionamiento de bienes: la pantalla entera la arma `siaf-documents-records-page`. */
@Component({
  selector: 'siaf-acondicionamiento-bienes-documents',
  standalone: true,
  imports: [DocumentsRecordsPageComponent],
  template: `<siaf-documents-records-page [config]="config" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcondicionamientoBienesDocumentsComponent {
  readonly config = ACONDICIONAMIENTO_DOCUMENTS_CONFIG;
}
