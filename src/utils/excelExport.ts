import * as XLSX from 'xlsx';
import { APP_CONFIG } from '../config';
import type {
  ExamResult,
  ItemResponse,
  ItemStat,
  Question,
} from '../types';
import { computeItemAnalysis, getResultKey } from './analytics';
import { getCorrectKeyLabel, getQuestionTypeLabel } from './blueprint';

function formatIntegritySummary(result: ExamResult) {
  const statusSubmit =
    result.submissionReason === 'violation_limit'
      ? 'Auto-Submit (Batas 3x Pelanggaran)'
      : 'Normal (Terkirim Siswa)';
  const catatan =
    result.violationsCount && result.violationsCount > 0
      ? `${result.violationsCount}x Peringatan Pindah Tab / Keluar Layar Penuh`
      : 'Tertib (0 Pelanggaran)';
  const logHistory =
    result.violationLogs && result.violationLogs.length > 0
      ? result.violationLogs
          .map((l) => `[${l.timestamp}] ${l.reason}`)
          .join(' | ')
      : '-';
  return { statusSubmit, catatan, logHistory };
}

function buildWorksheet(
  rows: (string | number)[][],
  options: {
    enableAutoFilter?: boolean;
    filterLastRowIndex?: number;
    minWidth?: number;
    maxWidth?: number;
    compactFromColIdx?: number;
    compactCount?: number;
  } = {}
): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const colWidths: { wch: number }[] = [];
  const colCount = rows[0]?.length || 0;

  for (let c = 0; c < colCount; c++) {
    if (
      options.compactFromColIdx !== undefined &&
      options.compactCount !== undefined &&
      c >= options.compactFromColIdx &&
      c < options.compactFromColIdx + options.compactCount
    ) {
      colWidths.push({ wch: 5 });
      continue;
    }
    let maxLen = options.minWidth ?? 10;
    for (let r = 0; r < rows.length; r++) {
      const val = rows[r]?.[c];
      const len = String(val ?? '').length + 2;
      if (len > maxLen) maxLen = len;
    }
    colWidths.push({ wch: Math.min(options.maxWidth ?? 45, maxLen) });
  }
  ws['!cols'] = colWidths;

  if (options.enableAutoFilter && colCount > 0 && rows.length > 1) {
    const lastRow =
      options.filterLastRowIndex !== undefined
        ? options.filterLastRowIndex
        : rows.length - 1;
    ws['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: lastRow, c: colCount - 1 },
      }),
    };
  }
  return ws;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, '').slice(0, 31);
}

function buildRekapSheet(results: ExamResult[]): XLSX.WorkSheet {
  const headers = [
    'No',
    'Waktu Submit',
    'Nama Lengkap Siswa',
    'Mata Pelajaran',
    'Kelas',
    'Nomor Absen',
    'Tanggal Lahir',
    'Jawaban Benar',
    'Jawaban Salah',
    'Nilai Akhir',
    'Status KKTP',
    'Pelanggaran (x)',
    'Status Pengerjaan',
  ];

  const dataRows = results.map((res, idx) => {
    const isLulus = res.status === 'Lulus' || res.nilai >= APP_CONFIG.KKTP;
    const { statusSubmit } = formatIntegritySummary(res);
    return [
      idx + 1,
      res.timestamp || '-',
      res.nama || '-',
      res.mataPelajaran || APP_CONFIG.MATA_PELAJARAN,
      res.kelas || APP_CONFIG.KELAS,
      res.noAbsen || '-',
      res.tglLahir || '-',
      Number(res.benar ?? 0),
      Number(res.salah ?? 0),
      Number(res.nilai ?? 0),
      isLulus ? 'Lulus' : 'Belum Lulus',
      Number(res.violationsCount ?? 0),
      statusSubmit,
    ];
  });

  return buildWorksheet([headers, ...dataRows], {
    enableAutoFilter: true,
    minWidth: 10,
    maxWidth: 40,
  });
}

function buildStatsSummarySheet(results: ExamResult[]): XLSX.WorkSheet {
  const total = results.length;
  const lulus = results.filter(
    (r) => r.status === 'Lulus' || r.nilai >= APP_CONFIG.KKTP
  ).length;
  const tuntasPct = total > 0 ? Math.round((lulus / total) * 100) : 0;
  const remedial = total - lulus;
  const avg =
    total > 0
      ? Math.round(
          (results.reduce((acc, r) => acc + (Number(r.nilai) || 0), 0) /
            total) *
            100
        ) / 100
      : 0;
  const highest =
    total > 0 ? Math.max(...results.map((r) => Number(r.nilai) || 0)) : 0;
  const lowest =
    total > 0 ? Math.min(...results.map((r) => Number(r.nilai) || 0)) : 0;
  const autoSubmits = results.filter(
    (r) => r.submissionReason === 'violation_limit'
  ).length;

  const rows: (string | number)[][] = [
    ['Indikator Statistik', 'Nilai', 'Keterangan'],
    ['Sekolah', APP_CONFIG.SEKOLAH, 'Kabupaten Jembrana'],
    ['Mata Pelajaran', APP_CONFIG.MATA_PELAJARAN, `Kelas ${APP_CONFIG.KELAS}`],
    ['Materi Pokok', APP_CONFIG.MATERI, `KKTP: ${APP_CONFIG.KKTP}`],
    ['Total Peserta Ujian', total, 'Siswa'],
    ['Siswa Tuntas (Lulus KKTP)', lulus, `${tuntasPct}% ketuntasan klasikal`],
    ['Siswa Perlu Remedial', remedial, `Nilai < ${APP_CONFIG.KKTP}`],
    ['Nilai Rata-Rata Kelas', avg, 'Skala 0 - 100'],
    ['Nilai Tertinggi', highest, 'Skala 0 - 100'],
    ['Nilai Terendah', lowest, 'Skala 0 - 100'],
    [
      'Auto-Submit (Batas Pelanggaran 3x)',
      autoSubmits,
      'Dihentikan otomatis sistem',
    ],
  ];

  return buildWorksheet(rows, {
    enableAutoFilter: true,
    minWidth: 12,
    maxWidth: 48,
  });
}

function buildMatrixSheet(
  results: ExamResult[],
  questions: Question[],
  itemStats: ItemStat[],
  allResponses: Map<string, Record<number, ItemResponse>>
): XLSX.WorkSheet {
  const headers: (string | number)[] = [
    'No',
    'Nomor Absen',
    'Nama Siswa',
    'Kelas',
    ...questions.map((_, i) => `S${i + 1}`),
    'Total Skor',
    'Nilai Akhir',
    'Status KKTP',
    'Durasi Pengerjaan',
    'Jumlah Pelanggaran',
    'Waktu Submit',
  ];

  const studentRows = results.map((res, idx) => {
    const respMap = allResponses.get(getResultKey(res)) || {};
    const itemScores = questions.map((q) => {
      const resp = respMap[q.id];
      if (!resp) return 0;
      if (resp.status === 'benar') return 1;
      if (resp.status === 'sebagian') return Number(resp.score);
      return 0;
    });
    const isLulus =
      res.status === 'Lulus' || (res.nilai ?? 0) >= APP_CONFIG.KKTP;

    return [
      idx + 1,
      res.noAbsen || '-',
      res.nama || '-',
      res.kelas || APP_CONFIG.KELAS,
      ...itemScores,
      Number(res.benar ?? 0),
      Number(res.nilai ?? 0),
      isLulus ? 'Tuntas' : 'Remedial',
      res.durasiPengerjaan || '-',
      Number(res.violationsCount ?? 0),
      res.timestamp || '-',
    ];
  });

  const footerRows: (string | number)[][] = [
    [
      '',
      '',
      'KUNCI JAWABAN',
      '',
      ...questions.map((q) => getCorrectKeyLabel(q)),
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      '',
      '',
      'JUMLAH BENAR (Σ)',
      '',
      ...itemStats.map((s) => s.correctCount),
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      '',
      '',
      'KETERCAPAIAN (%)',
      '',
      ...itemStats.map((s) => s.persentaseKetercapaian),
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      '',
      '',
      'TINGKAT KESUKARAN',
      '',
      ...itemStats.map((s) => s.klasifikasiKesukaran),
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      '',
      '',
      'DAYA PEMBEDA (D)',
      '',
      ...itemStats.map((s) => s.dayaPembeda),
      '',
      '',
      '',
      '',
      '',
      '',
    ],
  ];

  return buildWorksheet([headers, ...studentRows, ...footerRows], {
    enableAutoFilter: true,
    filterLastRowIndex: studentRows.length,
    minWidth: 8,
    maxWidth: 36,
    compactFromColIdx: 4,
    compactCount: questions.length,
  });
}

function buildItemStatsSheet(
  questions: Question[],
  itemStats: ItemStat[]
): XLSX.WorkSheet {
  const headers = [
    'No Soal',
    'Elemen / CP',
    'Topik / Materi Pokok',
    'Bentuk Soal',
    'Level Kognitif',
    'Kunci Jawaban',
    'Bobot Skor',
    'Jumlah Benar',
    'Benar Sebagian',
    'Jumlah Salah',
    'Total Siswa',
    'Ketercapaian (%)',
    'Kesukaran Empiris',
    'Daya Pembeda (D)',
    'Interpretasi Daya Pembeda',
  ];

  const rows = itemStats.map((stat, idx) => {
    const q = questions[idx];
    return [
      stat.questionNumber,
      stat.elemen,
      stat.topic,
      getQuestionTypeLabel(q?.type ?? stat.type),
      stat.levelKognitif,
      stat.kunciJawaban,
      Number(stat.bobot ?? 1),
      Number(stat.correctCount),
      Number(stat.partialCount),
      Number(stat.wrongCount),
      Number(stat.totalStudents),
      Number(stat.persentaseKetercapaian),
      stat.klasifikasiKesukaran,
      Number(stat.dayaPembeda),
      stat.dayaPembedaLabel,
    ];
  });

  return buildWorksheet([headers, ...rows], {
    enableAutoFilter: true,
    minWidth: 10,
    maxWidth: 40,
  });
}

function buildIntegritySheet(results: ExamResult[]): XLSX.WorkSheet {
  const headers = [
    'No',
    'Nomor Absen',
    'Nama Siswa',
    'Kelas',
    'Mata Pelajaran',
    'Benar',
    'Salah',
    'Nilai Akhir',
    'Status KKTP',
    'Durasi Pengerjaan',
    'Jumlah Pelanggaran',
    'Status Pengerjaan',
    'Catatan Integritas',
    'Riwayat Waktu Pelanggaran',
    'Waktu Submit',
  ];

  const rows = results.map((res, idx) => {
    const isLulus =
      res.status === 'Lulus' || (res.nilai ?? 0) >= APP_CONFIG.KKTP;
    const { statusSubmit, catatan, logHistory } = formatIntegritySummary(res);
    return [
      idx + 1,
      res.noAbsen || '-',
      res.nama || '-',
      res.kelas || APP_CONFIG.KELAS,
      res.mataPelajaran || APP_CONFIG.MATA_PELAJARAN,
      Number(res.benar ?? 0),
      Number(res.salah ?? 0),
      Number(res.nilai ?? 0),
      isLulus ? 'Tuntas' : 'Remedial',
      res.durasiPengerjaan || '-',
      Number(res.violationsCount ?? 0),
      statusSubmit,
      catatan,
      logHistory,
      res.timestamp || '-',
    ];
  });

  return buildWorksheet([headers, ...rows], {
    enableAutoFilter: true,
    minWidth: 10,
    maxWidth: 48,
  });
}

export function exportResultsToExcel(
  results: ExamResult[],
  questions: Question[]
): void {
  const wb = XLSX.utils.book_new();
  const { itemStats, allResponses } = computeItemAnalysis(results, questions);
  XLSX.utils.book_append_sheet(
    wb,
    buildRekapSheet(results),
    sanitizeSheetName('Rekap Nilai')
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildStatsSummarySheet(results),
    sanitizeSheetName('Ringkasan Statistik')
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildMatrixSheet(results, questions, itemStats, allResponses),
    sanitizeSheetName('Detail Jawaban & Butir')
  );
  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `Rekap_Nilai_Tes_Sumatif_Kelas_${APP_CONFIG.KELAS.replace(/[^a-zA-Z0-9_-]/g, '_')}_${dateStr}.xlsx`
  );
}

export function exportItemMatrixToExcel(
  results: ExamResult[],
  questions: Question[],
  precomputedStats?: ItemStat[],
  precomputedResponses?: Map<string, Record<number, ItemResponse>>
): void {
  const wb = XLSX.utils.book_new();
  let itemStats = precomputedStats;
  let allResponses = precomputedResponses;
  if (!itemStats || !allResponses) {
    const computed = computeItemAnalysis(results, questions);
    itemStats = computed.itemStats;
    allResponses = computed.allResponses;
  }

  XLSX.utils.book_append_sheet(
    wb,
    buildMatrixSheet(results, questions, itemStats, allResponses),
    sanitizeSheetName('Matriks Jawaban')
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildItemStatsSheet(questions, itemStats),
    sanitizeSheetName('Statistik Butir Soal')
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildIntegritySheet(results),
    sanitizeSheetName('Rekap Nilai & Integritas')
  );

  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `Matriks_Analisis_Butir_Soal_Kelas_${APP_CONFIG.KELAS.replace(/[^a-zA-Z0-9_-]/g, '_')}_${dateStr}.xlsx`
  );
}
