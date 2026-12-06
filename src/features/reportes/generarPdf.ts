import { jsPDF } from 'jspdf'
import { autoTable, type CellHookData, type RowInput } from 'jspdf-autotable'

type Color = [number, number, number]
import { tituloPeriodo, ZONA } from '../../lib/fechas'
import { numero2, numeroReporte, redondear } from '../../lib/formato'
import { MARCA } from '../../lib/marca'
import type { FilaReporte, Rango } from '../../lib/tipos'

// Colores tomados del reporte original
const AZUL: Color = [30, 79, 138]
const TEXTO: Color = [34, 34, 34]
const BORDE: Color = [203, 213, 225]
const FONDO_TOTAL: Color = [226, 232, 240]
const FONDO_BALANCE: Color = [238, 244, 251]
const ROJO: Color = [185, 28, 28]

const MARGEN = 48
const VACIO = '—'

type Doc = jsPDF & { lastAutoTable?: { finalY: number } }

export function totalesReporte(filas: FilaReporte[]) {
  const ingresos = redondear(filas.filter((f) => f.tipo === 'ingreso').reduce((s, f) => s + f.total, 0))
  const egresos = redondear(filas.filter((f) => f.tipo === 'egreso').reduce((s, f) => s + f.total, 0))
  return { ingresos, egresos, balance: redondear(ingresos - egresos) }
}

export function nombreArchivo(rango: Rango): string {
  return `Reporte_Financiero_${tituloPeriodo(rango).replace(/[^\p{L}\p{N}]+/gu, '_')}.pdf`
}

/** Genera el Estado de Resultados con el mismo formato del reporte en papel */
export function generarPdfEstadoResultados(filas: FilaReporte[], rango: Rango): jsPDF {
  const doc: Doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const ancho = doc.internal.pageSize.getWidth()
  const alto = doc.internal.pageSize.getHeight()
  const totales = totalesReporte(filas)

  // Encabezado
  let y = 58
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(19)
  doc.setTextColor(...AZUL)
  doc.text(`${MARCA.nombre} ${MARCA.comunidad}`.toUpperCase(), ancho / 2, y, { align: 'center' })
  y += 20
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor(70, 70, 70)
  doc.text(`Reporte Financiero ${tituloPeriodo(rango)}`, ancho / 2, y, { align: 'center' })
  y += 14
  doc.setDrawColor(...AZUL)
  doc.setLineWidth(1.5)
  doc.line(MARGEN, y, ancho - MARGEN, y)
  y += 30

  // Ingresos
  y = tituloSeccion(doc, 'INGRESOS', y)
  y = tablaDetalle(doc, 'INGRESO', filas.filter((f) => f.tipo === 'ingreso'), 'TOTAL INGRESOS', totales.ingresos, y)

  // Egresos
  y = tituloSeccion(doc, 'EGRESOS', y + 26)
  y = tablaDetalle(doc, 'EGRESO', filas.filter((f) => f.tipo === 'egreso'), 'TOTAL EGRESOS', totales.egresos, y)

  // Resumen y balance final (título + 4 filas deben quedar juntos)
  y = tituloSeccion(doc, 'RESUMEN Y BALANCE FINAL', y + 26, 100)
  autoTable(doc, {
    startY: y,
    margin: { left: MARGEN, right: MARGEN },
    tableWidth: 300,
    theme: 'grid',
    rowPageBreak: 'avoid',
    head: [['CONCEPTO', 'MONTO']],
    body: [
      ['Total Ingresos', numero2(totales.ingresos)],
      ['Total Egresos', numero2(totales.egresos)],
      ['Balance Neto', numero2(totales.balance)],
    ],
    styles: estilosBase(),
    headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold', fontSize: 9.5 },
    didParseCell: (d: CellHookData) => {
      if (d.column.index === 1) d.cell.styles.halign = 'right'
      if (d.section === 'body' && d.row.index === 2) {
        d.cell.styles.fontStyle = 'bold'
        d.cell.styles.fontSize = 11
        d.cell.styles.fillColor = FONDO_BALANCE
        d.cell.styles.textColor = totales.balance < 0 ? ROJO : AZUL
      }
    },
  })

  // Pie de página
  const generado = new Intl.DateTimeFormat('es-HN', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' }).format(new Date())
  const paginas = doc.getNumberOfPages()
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(140, 140, 140)
    doc.text(`Generado el ${generado}  ·  Página ${i} de ${paginas}`, ancho / 2, alto - 28, { align: 'center' })
  }

  return doc
}

function estilosBase() {
  return {
    font: 'helvetica',
    fontSize: 9.5,
    textColor: TEXTO,
    lineColor: BORDE,
    lineWidth: 0.6,
    valign: 'middle' as const,
    cellPadding: { top: 4.5, bottom: 4.5, left: 7, right: 7 },
  }
}

function tituloSeccion(doc: Doc, titulo: string, y: number, espacioMinimo = 80): number {
  // Si no cabe el título más el contenido mínimo, pasar a la siguiente página (deja libre el pie)
  if (y + espacioMinimo > doc.internal.pageSize.getHeight() - 50) {
    doc.addPage()
    y = 60
  }
  doc.setFillColor(...AZUL)
  doc.rect(MARGEN, y - 12, 3.5, 17, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...AZUL)
  doc.text(titulo, MARGEN + 10, y + 1)
  return y + 12
}

function tablaDetalle(
  doc: Doc,
  encabezado: string,
  filas: FilaReporte[],
  etiquetaTotal: string,
  total: number,
  y: number,
): number {
  const cuerpo: RowInput[] = filas.map((f) => [
    f.concepto,
    f.detalle,
    f.cantidad ? numeroReporte(f.cantidad) : VACIO,
    f.valor != null ? numeroReporte(f.valor) : VACIO,
    f.total ? numeroReporte(f.total) : VACIO,
  ])

  autoTable(doc, {
    startY: y,
    margin: { left: MARGEN, right: MARGEN },
    theme: 'grid',
    rowPageBreak: 'avoid',
    head: [[encabezado, 'DETALLE', 'CANT.', 'VALOR', 'TOTAL']],
    body: cuerpo,
    foot: [[{ content: etiquetaTotal, colSpan: 4 }, numeroReporte(total)]],
    showFoot: 'lastPage',
    styles: estilosBase(),
    headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold', fontSize: 9.5 },
    footStyles: { fillColor: FONDO_TOTAL, textColor: [17, 45, 80], fontStyle: 'bold', fontSize: 10.5 },
    columnStyles: {
      0: { cellWidth: 132 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 46 },
      3: { cellWidth: 58 },
      4: { cellWidth: 76 },
    },
    didParseCell: (d: CellHookData) => {
      const col = d.column.index
      if (col === 2) d.cell.styles.halign = 'center'
      if (col >= 3) d.cell.styles.halign = 'right'
      if (d.section === 'foot' && col === 0) d.cell.styles.halign = 'left'
      if (d.section === 'body' && col >= 2 && d.cell.raw === VACIO) d.cell.styles.textColor = [150, 150, 150]
    },
  })

  return doc.lastAutoTable?.finalY ?? y
}
