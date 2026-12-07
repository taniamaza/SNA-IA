import type { jsPDF } from 'jspdf';
import type { CellInput, UserOptions } from 'jspdf-autotable';

import { DestinoPedido, OperarioAcondicionamiento, PedidoExtraido, bienesDe } from '../models/acondicionamiento.model';

export interface DatosListaAcondicionamiento {
  codigoAcondicionamiento: string;
  fechaAcondicionamiento: string;
  /** Un pedido por lista, con sus operarios. */
  pedidos: { pedido: PedidoExtraido; operarios: OperarioAcondicionamiento[] }[];
}

type AutoTable = (pdf: jsPDF, opciones: UserOptions) => void;

// A4 horizontal, en milímetros.
const ANCHO = 297;
const ALTO = 210;
const MARGEN = 20;
const UTIL = ANCHO - MARGEN * 2;
const INICIO_CUERPO = 41;
const FIN_CUERPO = ALTO - 14;
const GRIS: [number, number, number] = [242, 242, 242];

const TABLA: UserOptions = {
  theme: 'grid',
  styles: { fontSize: 8, cellPadding: 1.1, textColor: 0, lineColor: 0, lineWidth: 0.2, valign: 'middle' },
  headStyles: { fillColor: GRIS, textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.2 },
  margin: { left: MARGEN, right: MARGEN },
};

const finTabla = (pdf: jsPDF): number => (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

function texto(pdf: jsPDF, valor: string, x: number, y: number, opciones: { negrita?: boolean; tamano?: number; alinear?: 'left' | 'center' | 'right' } = {}): void {
  pdf.setFont('helvetica', opciones.negrita ? 'bold' : 'normal');
  pdf.setFontSize(opciones.tamano ?? 8.5);
  pdf.text(valor, x, y, { align: opciones.alinear ?? 'left' });
}

function encabezado(pdf: jsPDF, lista: string, fecha: string, impresion: string, pagina: number, total: number): void {
  texto(pdf, 'Sistema Nacional de Abastecimiento', MARGEN + 2, 16);
  texto(pdf, 'Módulo Gestión de Almacén', MARGEN + 2, 20);
  texto(pdf, `Fecha de impresión: ${impresion} horas`, ANCHO - MARGEN - 2, 16, { alinear: 'right' });
  texto(pdf, `Página: ${pagina} de ${total}`, ANCHO - MARGEN - 2, 20, { alinear: 'right' });
  texto(pdf, 'LISTA N°', MARGEN + 24, 28, { alinear: 'center' });
  texto(pdf, lista, MARGEN + 24, 32, { alinear: 'center', negrita: true });
  texto(pdf, 'LISTA DE ACONDICIONAMIENTO', ANCHO / 2, 31, { alinear: 'center', negrita: true, tamano: 14 });
  texto(pdf, 'FECHA DE ACONDICIONAMIENTO', ANCHO - MARGEN - 26, 28, { alinear: 'center' });
  texto(pdf, fecha, ANCHO - MARGEN - 26, 32, { alinear: 'center', negrita: true });
}

/** Bloque «título gris + pares etiqueta: valor». Devuelve dónde termina. */
function bloque(pdf: jsPDF, titulo: string, filas: [string, string][], x: number, y: number, ancho: number, anchoEtiqueta: number, derecha = false): number {
  pdf.setFillColor(...GRIS);
  pdf.rect(x, y, ancho, 5, 'F');
  texto(pdf, titulo, x + ancho / 2, y + 3.6, { alinear: 'center', negrita: true });
  let fila = y + 9;
  for (const [etiqueta, valor] of filas) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const etiquetas = pdf.splitTextToSize(etiqueta, anchoEtiqueta - 2) as string[];
    const valores = pdf.splitTextToSize(valor, ancho - anchoEtiqueta - 3) as string[];
    pdf.text(etiquetas, x + anchoEtiqueta, fila, { align: 'right' });
    pdf.text(valores, derecha ? x + ancho - 2 : x + anchoEtiqueta + 3, fila, { align: derecha ? 'right' : 'left' });
    fila += Math.max(etiquetas.length, valores.length) * 3.6 + 2.6;
  }
  return fila;
}

function datosGenerales(pdf: jsPDF, datos: DatosListaAcondicionamiento, pedido: PedidoExtraido, operarios: OperarioAcondicionamiento[]): number {
  const lider = operarios.find((o) => o.lider);
  const y = INICIO_CUERPO;
  const uno = bloque(pdf, 'UNIDAD ORGANIZACIONAL', [
    ['Unidad Ejecutora:', '124 - CENTRO NACIONAL DE ABASTECIMIENTO DE RECURSOS ESTRATÉGICO EN SALUD'],
    ['Almacén:', '001139 - NO REFRIGERADOS'],
  ], MARGEN, y, 108, 31);
  const responsable = bloque(pdf, 'RESPONSABLE', [
    ['Operario líder de acondicionamiento:', lider?.nombre ?? 'Sin líder asignado'],
    ['Código de operario:', lider?.codigo ?? '-'],
    ['Operarios adicionales asignados:', String(operarios.length - (lider ? 1 : 0))],
  ], MARGEN, uno + 4, 108, 34);
  const parametros = bloque(pdf, 'PARÁMETROS DE ACONDICIONAMIENTO', [
    ['Código de acondicionamiento:', datos.codigoAcondicionamiento],
    ['Tipo de operación:', pedido.tipo],
    ['Zona de origen de bienes:', 'Zona de Clasificación'],
    ['Cartonización previa:', 'No'],
    ['Clasificación previa:', 'Sí'],
  ], MARGEN + 113, y, 78, 43);
  const resumen = bloque(pdf, 'RESUMEN', [
    ['Pedidos:', '1'],
    ['Destinos:', String(pedido.destinos.length)],
    ['Listas de extracción:', '1'],
    ['Contenedores recibidos:', String(pedido.destinos.length)],
    ['Bienes:', String(bienesDe(pedido).length)],
    ['Peso (teórico):', `${pedido.peso} kg`],
    ['Volumen (teórico):', `${pedido.volumen.toFixed(2)} m³`],
  ], MARGEN + 196, y, UTIL - 196, 36, true);
  return Math.max(responsable, parametros, resumen) + 2;
}

function unidad(pdf: jsPDF, autoTable: AutoTable, pedido: PedidoExtraido, destino: DestinoPedido, indice: number, y: number): void {
  autoTable(pdf, {
    ...TABLA,
    startY: y,
    head: [[{ content: `UNIDAD DE ACONDICIONAMIENTO ${indice + 1} de ${pedido.destinos.length}`, colSpan: 2 }]],
    body: [
      [
        { content: `Pedido:      ${pedido.codigo}\n\nDestino:    ${destino.codigo} - ${destino.nombre.toUpperCase()} - ${destino.zona.toUpperCase()}` },
        { content: 'UBICACIÓN DE BIENES ACONDICIONADOS\n\nZona de Despacho\n\nUbicación: ______________________________', styles: { halign: 'center' } },
      ],
    ],
    columnStyles: { 0: { cellWidth: UTIL - 92 }, 1: { cellWidth: 92 } },
  });
  autoTable(pdf, {
    ...TABLA,
    startY: finTabla(pdf),
    head: [['N°', 'LISTA DE EXTRACCIÓN', 'UBICACIÓN', 'LPN ORIGEN', 'CÓDIGO CUBSO', 'DESCRIPCIÓN', 'U. M.', 'CANTIDAD POR ACONDICIONAR', 'CANTIDAD VERIFICADA', 'LPN PARA DESPACHO']],
    body: destino.bienes.map((b, i) => [
      i + 1,
      'LE-2026-A-006',
      `01-01-02-0${indice + 1}`,
      `LPN-00${indice + 5}`,
      b.codigo,
      b.descripcion,
      'Unidad',
      parseInt(b.cantidad, 10),
      '',
      '',
    ]),
    columnStyles: {
      0: { cellWidth: 8 }, 1: { cellWidth: 25, halign: 'center' }, 2: { cellWidth: 22, halign: 'center' }, 3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 28, halign: 'center' }, 6: { cellWidth: 21, halign: 'center' }, 7: { cellWidth: 38, halign: 'center' },
      8: { cellWidth: 23 }, 9: { cellWidth: 27 },
    },
  });
}

function registroLpn(pdf: jsPDF, autoTable: AutoTable, y: number): void {
  const columnas = ['N°', 'UNIDAD DE ACONDICIONAMIENTO', 'LPN PARA DESPACHO', 'PESO REAL (KG)', 'VOLUMEN REAL (M³)'];
  autoTable(pdf, {
    ...TABLA,
    styles: { ...TABLA.styles, cellPadding: 0.5, halign: 'center' },
    startY: y,
    head: [[{ content: 'REGISTRO DE LPN ACONDICIONADOS', colSpan: 11 }], [...columnas, '', ...columnas]],
    body: Array.from({ length: 10 }, (_, i): CellInput[] => [i + 1, '', '', '', '', '', i + 11, '', '', '', '']),
    columnStyles: {
      0: { cellWidth: 8 }, 1: { cellWidth: 36 }, 2: { cellWidth: 38 }, 3: { cellWidth: 22 }, 4: { cellWidth: 22 },
      5: { cellWidth: UTIL - 252 },
      6: { cellWidth: 8 }, 7: { cellWidth: 36 }, 8: { cellWidth: 38 }, 9: { cellWidth: 22 }, 10: { cellWidth: 22 },
    },
  });
}

function incidencias(pdf: jsPDF, y: number): void {
  const mitad = UTIL / 2;
  pdf.setDrawColor(0);
  pdf.setLineWidth(0.2);
  pdf.setFillColor(...GRIS);
  pdf.rect(MARGEN, y, UTIL, 6, 'FD');
  texto(pdf, 'REGISTRO DE INCIDENCIAS', MARGEN + 2, y + 4.2, { negrita: true });
  for (const x of [MARGEN, MARGEN + mitad]) {
    pdf.rect(x, y + 6, mitad, 17);
    ['Unidad de acondicionamiento:', 'Línea:', 'Lista de Extracción:'].forEach((etiqueta, i) => {
      texto(pdf, etiqueta, x + 43, y + 10.5 + i * 5, { alinear: 'right' });
      texto(pdf, '_______________________________________', x + 47, y + 10.5 + i * 5);
    });
    pdf.rect(x, y + 23, 40, 17);
    pdf.rect(x + 40, y + 23, mitad - 40, 17);
    ['Bienes faltantes', 'Bienes dañados', 'Otros'].forEach((opcion, i) => {
      pdf.rect(x + 2, y + 24.8 + i * 5, 3.2, 3.2);
      texto(pdf, opcion, x + 9, y + 27.5 + i * 5);
    });
    texto(pdf, 'Observación:', x + 42, y + 27);
  }
}

function firmas(pdf: jsPDF, autoTable: AutoTable, y: number): void {
  autoTable(pdf, {
    ...TABLA,
    startY: y,
    tableWidth: 100,
    head: [['CONTENEDORES PARA DESPACHO', 'INCIDENCIAS']],
    body: [['', '']],
    bodyStyles: { minCellHeight: 27 },
    columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 50 } },
  });
  const firma = { content: 'Firma del Operario líder', colSpan: 2, styles: { halign: 'center', valign: 'bottom', textColor: 150, minCellHeight: 17 } } as const;
  autoTable(pdf, {
    ...TABLA,
    startY: y,
    margin: { left: ANCHO - MARGEN - 120, right: MARGEN },
    tableWidth: 120,
    head: [[{ content: 'CULMINACIÓN DE TAREAS\nDE ACONDICIONAMIENTO', colSpan: 2 }, { content: 'REGISTRO EN SGA', colSpan: 2 }]],
    body: [
      [firma, firma],
      ['Fecha:', '', 'Fecha:', ''],
      ['Hora:', '', 'Hora:', ''],
    ],
    columnStyles: { 0: { cellWidth: 18, halign: 'right' }, 1: { cellWidth: 42 }, 2: { cellWidth: 18, halign: 'right' }, 3: { cellWidth: 42 } },
  });
}

/**
 * Arma el PDF «Lista de acondicionamiento»: una lista por pedido, que empieza en hoja nueva y numera sus propias
 * páginas. Contiene los datos generales, una unidad de acondicionamiento por destino, el registro de LPN, las
 * incidencias y las firmas. Las librerías se cargan al imprimir.
 */
export async function construirListaAcondicionamiento(datos: DatosListaAcondicionamiento, ahora = new Date()): Promise<jsPDF> {
  const [{ default: JsPdf }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const pdf = new JsPdf({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  pdf.setProperties({ title: 'LISTA DE ACONDICIONAMIENTO' });
  const impresion = `${ahora.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${ahora.toLocaleTimeString('es-PE', { hour12: false })}`;
  const listas: { codigo: string; desde: number; hasta: number }[] = [];

  datos.pedidos.forEach(({ pedido, operarios }, n) => {
    if (n > 0) pdf.addPage();
    const desde = pdf.getNumberOfPages();
    let y = datosGenerales(pdf, datos, pedido, operarios);

    /** Cada sección va entera: si no cabe, pasa a la hoja siguiente. */
    const seccion = (alto: number, dibujar: (y: number) => void): void => {
      if (y + alto > FIN_CUERPO) {
        pdf.addPage();
        y = INICIO_CUERPO;
      }
      dibujar(y);
    };

    pedido.destinos.forEach((destino, i) => {
      seccion(35 + destino.bienes.length * 8, (inicio) => {
        unidad(pdf, autoTable, pedido, destino, i, inicio);
        y = finTabla(pdf) + 5;
      });
    });
    seccion(58, (inicio) => {
      registroLpn(pdf, autoTable, inicio);
      y = finTabla(pdf) + 5;
    });
    seccion(40, (inicio) => {
      incidencias(pdf, inicio);
      y = inicio + 45;
    });
    seccion(46, (inicio) => firmas(pdf, autoTable, inicio));

    listas.push({ codigo: `LA-2026-A-${String(n + 1).padStart(3, '0')}`, desde, hasta: pdf.getNumberOfPages() });
  });

  // Los encabezados van al final, cuando ya se sabe cuántas hojas ocupa cada lista.
  for (const lista of listas) {
    for (let hoja = lista.desde; hoja <= lista.hasta; hoja++) {
      pdf.setPage(hoja);
      encabezado(pdf, lista.codigo, datos.fechaAcondicionamiento, impresion, hoja - lista.desde + 1, lista.hasta - lista.desde + 1);
    }
  }
  return pdf;
}

/** Abre la lista en una pestaña, desde donde se imprime o descarga; si el navegador la bloquea, la descarga. */
export async function imprimirListaAcondicionamiento(datos: DatosListaAcondicionamiento): Promise<void> {
  // La pestaña se abre antes de esperar nada: después, el navegador la trataría como ventana emergente.
  const pestana = window.open('', '_blank');
  const pdf = await construirListaAcondicionamiento(datos);
  if (pestana) pestana.location.href = URL.createObjectURL(pdf.output('blob'));
  else pdf.save('LISTA DE ACONDICIONAMIENTO.pdf');
}
