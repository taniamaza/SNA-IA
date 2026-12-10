import { ChangeDetectionStrategy, Component } from '@angular/core';

import { DocumentsRecordsPageComponent } from '../../../../../shared/components/documents-records-page/documents-records-page.component';
import { DESPACHO_DOCUMENTS_CONFIG } from '../../config/despacho-bienes-documents.config';

/** «Documentos y registros» de Despacho y entrega de bienes: la pantalla entera la arma `siaf-documents-records-page`. */
@Component({
  selector: 'siaf-despacho-bienes-documents',
  standalone: true,
  imports: [DocumentsRecordsPageComponent],
  template: `<siaf-documents-records-page [config]="config" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DespachoBienesDocumentsComponent {
  readonly config = DESPACHO_DOCUMENTS_CONFIG;
}
