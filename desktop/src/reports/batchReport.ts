import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { BatchDetailData } from '../data/types'
import { storageLabel, inspectionLabel } from '../display'
import { BATCH_STAGES, stageLabel } from '../domain/stages'
import { formatDate, formatDateTime } from '../domain/time'
import { StorageType } from '../domain/types'

const MARGIN = 14
const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const INK: [number, number, number] = [23, 27, 25]
const MUTED: [number, number, number] = [102, 113, 108]
const GREEN: [number, number, number] = [8, 122, 104]
const LINE: [number, number, number] = [227, 233, 230]
const SOFT: [number, number, number] = [241, 245, 243]
const PAPER: [number, number, number] = [246, 247, 247]

type TableDocument = jsPDF & {
  lastAutoTable?: { finalY: number }
}

function lastY(doc: jsPDF, fallback: number): number {
  return (doc as TableDocument).lastAutoTable?.finalY ?? fallback
}

function nowText(): string {
  return formatDateTime(new Date().toISOString())
}

function drawHeader(doc: jsPDF, title: string, detail: BatchDetailData): number {
  doc.setFillColor(...PAPER)
  doc.rect(0, 0, PAGE_WIDTH, 31, 'F')
  doc.setFillColor(...GREEN)
  doc.rect(0, 0, 4, 31, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...INK)
  doc.text('YieldTrack', MARGIN, 13)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(...MUTED)
  doc.text('SLAUGHTERHOUSE', MARGIN, 18)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...GREEN)
  doc.text(title.toUpperCase(), PAGE_WIDTH - MARGIN, 11, { align: 'right' })

  doc.setFontSize(13)
  doc.setTextColor(...INK)
  doc.text(detail.overview.batchNumber, PAGE_WIDTH - MARGIN, 19, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...MUTED)
  doc.text(
    `${detail.overview.ownerName} · ${detail.overview.kindName}`,
    PAGE_WIDTH - MARGIN,
    24,
    { align: 'right' },
  )

  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.2)
  doc.line(MARGIN, 31, PAGE_WIDTH - MARGIN, 31)
  return 39
}

function sectionTitle(doc: jsPDF, label: string, y: number): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(...GREEN)
  doc.text(label.toUpperCase(), MARGIN, y)
  doc.setDrawColor(...LINE)
  doc.line(MARGIN, y + 2.5, PAGE_WIDTH - MARGIN, y + 2.5)
  return y + 9
}

function factGrid(
  doc: jsPDF,
  rows: Array<[string, string]>,
  startY: number,
): number {
  const columnWidth = CONTENT_WIDTH / 2
  let y = startY

  rows.forEach(([label, value], index) => {
    const column = index % 2
    const x = MARGIN + column * columnWidth
    if (column === 0 && index > 0) y += 12.5
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(...MUTED)
    doc.text(label.toUpperCase(), x, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...INK)
    doc.text(doc.splitTextToSize(value || '—', columnWidth - 6), x, y + 4.5)
  })

  return y + (rows.length % 2 === 0 ? 14 : 18)
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed <= PAGE_HEIGHT - 20) return y
  doc.addPage()
  return 20
}

function summaryMetrics(doc: jsPDF, detail: BatchDetailData, startY: number): number {
  const y = sectionTitle(doc, 'Batch summary', startY)
  const metrics = [
    ['Head', String(detail.overview.headCount)],
    ['Live', `${detail.overview.liveWeightKg.toFixed(1)} kg`],
    ['Carcass', `${detail.overview.carcassWeightKg.toFixed(1)} kg`],
    ['Cuts', `${detail.overview.cutWeightKg.toFixed(1)} kg`],
    ['Packages', String(detail.overview.packages)],
  ]
  const width = CONTENT_WIDTH / metrics.length

  metrics.forEach(([label, value], index) => {
    const x = MARGIN + index * width
    if (index > 0) {
      doc.setDrawColor(...LINE)
      doc.line(x, y - 1, x, y + 16)
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...INK)
    doc.text(value, x + 4, y + 6)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...MUTED)
    doc.text(label.toUpperCase(), x + 4, y + 11)
  })

  return y + 21
}

function signatureBlock(
  doc: jsPDF,
  startY: number,
  parties: [string, string],
): number {
  let y = ensureSpace(doc, startY, 58)
  y = sectionTitle(doc, 'Signatures', y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text(
    'Signing confirms the batch details above were checked and accepted.',
    MARGIN,
    y,
  )
  y += 10

  const columnWidth = (CONTENT_WIDTH - 12) / 2
  const top = y

  parties.forEach((party, index) => {
    const x = MARGIN + index * (columnWidth + 12)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...INK)
    doc.text(party.toUpperCase(), x, top)

    doc.setDrawColor(...MUTED)
    doc.setLineWidth(0.2)
    doc.line(x, top + 12, x + columnWidth, top + 12)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...MUTED)
    doc.text('Printed name', x, top + 16)

    doc.line(x, top + 27, x + columnWidth, top + 27)
    doc.text('Signature', x, top + 31)

    doc.line(x, top + 42, x + columnWidth, top + 42)
    doc.text('Date / time', x, top + 46)
  })

  return top + 55
}

function drawFooters(doc: jsPDF): void {
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...MUTED)
    doc.text(`Generated ${nowText()} · YieldTrack`, MARGIN, PAGE_HEIGHT - 8)
    doc.text(`Page ${page} of ${pages}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 8, {
      align: 'right',
    })
  }
}

function asBytes(doc: jsPDF): number[] {
  return Array.from(new Uint8Array(doc.output('arraybuffer')))
}

function ownerRows(detail: BatchDetailData): Array<[string, string]> {
  return [
    ['Owner / farm', detail.owner.name || detail.overview.ownerName],
    ['Contact person', detail.owner.contactName],
    ['Phone', detail.owner.phone],
    ['Email', detail.owner.email],
    ['Origin / pickup address', detail.owner.address],
    ['Booking reference', detail.owner.bookingRef ?? '—'],
    ['Animal kind', detail.overview.kindName],
    ['Head count', String(detail.overview.headCount)],
    ['Received', formatDate(detail.overview.receivedDate)],
    ['Scheduled pickup', detail.owner.scheduledAt ? formatDateTime(detail.owner.scheduledAt) : '—'],
  ]
}

export function buildIntakePdf(detail: BatchDetailData): number[] {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = drawHeader(doc, 'Batch intake / origin record', detail)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  const intro = doc.splitTextToSize(
    'Record of the animals and live weights handed over for processing. This sheet travels with the batch from pickup.',
    CONTENT_WIDTH,
  )
  doc.text(intro, MARGIN, y)
  y += intro.length * 4.5 + 5

  y = sectionTitle(doc, 'Origin', y)
  y = factGrid(doc, ownerRows(detail), y)

  y = sectionTitle(doc, 'Live weight list', y)
  autoTable(doc, {
    startY: y,
    head: [['#', 'Tag', 'Live weight (kg)', 'Notes']],
    body: detail.animals.length > 0
      ? detail.animals.map((animal) => [
          String(animal.sequence),
          animal.tagNumber ?? '—',
          animal.liveWeightKg.toFixed(1),
          animal.notes ?? '',
        ])
      : [['', 'No animals recorded', '', '']],
    foot: [['', 'Total', detail.overview.liveWeightKg.toFixed(1), '']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2,
      lineColor: LINE,
      lineWidth: 0.1,
      textColor: INK,
    },
    headStyles: {
      fillColor: SOFT,
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    footStyles: {
      fillColor: SOFT,
      textColor: INK,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'right', cellWidth: 12 },
      1: { cellWidth: 58 },
      2: { halign: 'right', cellWidth: 34 },
      3: { cellWidth: 78 },
    },
    margin: { left: MARGIN, right: MARGIN },
  })
  y = lastY(doc, y) + 12

  y = ensureSpace(doc, y, 22)
  doc.setFillColor(...SOFT)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 16, 2, 2, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...INK)
  doc.text(
    doc.splitTextToSize(
      'Declaration: the owner or representative confirms the animals, tags and live weights above were handed over for slaughter and processing.',
      CONTENT_WIDTH - 8,
    ),
    MARGIN + 4,
    y + 6,
  )
  y += 24

  signatureBlock(doc, y, ['Owner / representative', 'Booking officer'])
  drawFooters(doc)
  return asBytes(doc)
}

export function buildReleasePdf(detail: BatchDetailData): number[] {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = drawHeader(doc, 'Batch release / handover record', detail)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  const intro = doc.splitTextToSize(
    'Release record for the finished batch. Check the cuts, packages and expiry dates before the owner signs.',
    CONTENT_WIDTH,
  )
  doc.text(intro, MARGIN, y)
  y += intro.length * 4.5 + 4

  y = sectionTitle(doc, 'Batch and owner', y)
  y = factGrid(
    doc,
    [
      ['Owner / farm', detail.owner.name || detail.overview.ownerName],
      ['Contact person', detail.owner.contactName],
      ['Phone', detail.owner.phone],
      ['Email', detail.owner.email],
      ['Address', detail.owner.address],
      ['Booking reference', detail.owner.bookingRef ?? '—'],
      ['Received', formatDate(detail.overview.receivedDate)],
      [
        'Completed',
        detail.overview.completedAt ? formatDateTime(detail.overview.completedAt) : '—',
      ],
    ],
    y,
  )

  y = summaryMetrics(doc, detail, y)

  y = sectionTitle(doc, 'Process history', y)
  autoTable(doc, {
    startY: y,
    head: [['Stage', 'Started', 'Completed']],
    body: detail.stages.length > 0
      ? detail.stages.map((stage) => [
          BATCH_STAGES.find((item) => item.id === stage.stage)?.label ?? stageLabel(stage.stage),
          formatDateTime(stage.startedAt),
          stage.completedAt ? formatDateTime(stage.completedAt) : 'In progress',
        ])
      : [['—', 'No process history recorded', '—']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 1.8,
      lineColor: LINE,
      lineWidth: 0.1,
      textColor: INK,
    },
    headStyles: {
      fillColor: SOFT,
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    columnStyles: {
      0: { cellWidth: 62 },
      1: { cellWidth: 55 },
      2: { cellWidth: 65 },
    },
    margin: { left: MARGIN, right: MARGIN },
  })
  y = lastY(doc, y) + 10

  y = ensureSpace(doc, y, 30)
  y = sectionTitle(doc, 'Animals', y)
  autoTable(doc, {
    startY: y,
    head: [['#', 'Tag', 'Live (kg)', 'Carcass (kg)', 'Inspection']],
    body: detail.animals.length > 0
      ? detail.animals.map((animal) => [
          String(animal.sequence),
          animal.tagNumber ?? '—',
          animal.liveWeightKg.toFixed(1),
          animal.hotCarcassKg != null ? animal.hotCarcassKg.toFixed(1) : '—',
          inspectionLabel(animal.inspectionStatus),
        ])
      : [['—', 'No animals recorded', '—', '—', '—']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 1.8,
      lineColor: LINE,
      lineWidth: 0.1,
      textColor: INK,
    },
    headStyles: {
      fillColor: SOFT,
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    columnStyles: {
      0: { halign: 'right', cellWidth: 12 },
      1: { cellWidth: 52 },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', cellWidth: 34 },
      4: { cellWidth: 54 },
    },
    margin: { left: MARGIN, right: MARGIN },
  })
  y = lastY(doc, y) + 10

  y = ensureSpace(doc, y, 30)
  y = sectionTitle(doc, 'Packed yield', y)
  autoTable(doc, {
    startY: y,
    head: [['Tag', 'Cut', 'Weight (kg)', 'Pkgs', 'Storage', 'Expires']],
    body: detail.yieldLines.length > 0
      ? detail.yieldLines.map((line) => {
          const animal = detail.animals.find((item) => item.id === line.animalId)
          return [
            animal?.tagNumber ?? `#${animal?.sequence ?? line.sequence}`,
            line.cutName,
            line.weightKg.toFixed(1),
            String(line.packages),
            storageLabel(line.storageType as StorageType),
            formatDate(line.expiryDate),
          ]
        })
      : [['—', 'No packed yield recorded', '—', '—', '—', '—']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 1.8,
      lineColor: LINE,
      lineWidth: 0.1,
      textColor: INK,
    },
    headStyles: {
      fillColor: SOFT,
      textColor: MUTED,
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 50 },
      2: { halign: 'right', cellWidth: 24 },
      3: { halign: 'right', cellWidth: 12 },
      4: { cellWidth: 30 },
      5: { cellWidth: 38 },
    },
    margin: { left: MARGIN, right: MARGIN },
  })
  y = lastY(doc, y) + 12

  y = ensureSpace(doc, y, 22)
  doc.setFillColor(...SOFT)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 16, 2, 2, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...INK)
  doc.text(
    doc.splitTextToSize(
      'Declaration: the owner or representative confirms the batch, cuts, packages and expiry details above were received in good condition.',
      CONTENT_WIDTH - 8,
    ),
    MARGIN + 4,
    y + 6,
  )
  y += 24

  signatureBlock(doc, y, ['Owner / representative', 'Releasing staff'])
  drawFooters(doc)
  return asBytes(doc)
}

export function intakeFileName(detail: BatchDetailData): string {
  return `intake-${detail.overview.batchNumber}.pdf`
}

export function releaseFileName(detail: BatchDetailData): string {
  return `release-${detail.overview.batchNumber}.pdf`
}
