import { jsPDF } from 'jspdf';
import { APP_CONFIG, formatTanggalIndonesia } from '../config';
import type { ExamResult, Question } from '../types';
import { computeItemAnalysis } from './analytics';
import { getCorrectKeyLabel } from './blueprint';

function cleanPdfText(text: string): string {
  return String(text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u00d7/g, 'x')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=');
}

async function svgToPngDataUrl(svgString: string): Promise<string | null> {
  try {
    const svgBlob = new Blob([svgString], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    return await new Promise<string | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 1080;
          canvas.height = 380;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/png');
            URL.revokeObjectURL(url);
            resolve(dataUrl);
            return;
          }
        } catch {
          // ignore
        }
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

export function downloadStudentResultPdf(result: ExamResult): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PEMERINTAH KABUPATEN JEMBRANA', pageW / 2, y, { align: 'center' });
  y += 5;
  doc.text('DINAS PENDIDIKAN KEPEMUDAAN DAN OLAHRAGA', pageW / 2, y, {
    align: 'center',
  });
  y += 5.5;
  doc.setFontSize(13);
  doc.text(APP_CONFIG.SEKOLAH.toUpperCase(), pageW / 2, y, { align: 'center' });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Alamat: ${APP_CONFIG.ALAMAT_SEKOLAH}`, pageW / 2, y, {
    align: 'center',
  });
  y += 3;
  doc.setLineWidth(0.7);
  doc.line(15, y, pageW - 15, y);
  doc.setLineWidth(0.2);
  doc.line(15, y + 0.8, pageW - 15, y + 0.8);
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LEMBAR HASIL TES SUMATIF SISWA', pageW / 2, y, {
    align: 'center',
  });
  y += 9;

  doc.setDrawColor(200, 200, 200);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, y, pageW - 30, 36, 2, 2, 'FD');

  doc.setFontSize(10);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Nama Peserta', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${result.nama}`, 58, y);
  doc.setFont('helvetica', 'bold');
  doc.text('Mata Pelajaran', 115, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${result.mataPelajaran || APP_CONFIG.MATA_PELAJARAN}`, 150, y);

  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Nomor Absen', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${result.noAbsen}`, 58, y);
  doc.setFont('helvetica', 'bold');
  doc.text('Materi / Pokok', 115, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${cleanPdfText(APP_CONFIG.MATERI)}`, 150, y, { maxWidth: 45 });

  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Kelas', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${result.kelas || APP_CONFIG.KELAS}`, 58, y);
  doc.setFont('helvetica', 'bold');
  doc.text('Standar KKTP', 115, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${APP_CONFIG.KKTP} (Skala 100)`, 150, y);

  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text('Waktu Pengerjaan', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${result.timestamp}`, 58, y);

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('A. Hasil Perolehan Nilai Tes', 15, y);
  y += 5;

  doc.setFillColor(30, 58, 138);
  doc.rect(15, y, pageW - 30, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text('Komponen Penilaian', 20, y + 5.5);
  doc.text('Jumlah / Nilai', pageW - 45, y + 5.5, { align: 'right' });
  doc.setTextColor(0, 0, 0);
  y += 8;

  const totalSoal =
    (result.benar || 0) + (result.salah || 0) > 0
      ? (result.benar || 0) + (result.salah || 0)
      : 50;
  const integritasText =
    result.submissionReason === 'violation_limit'
      ? 'Dihentikan Otomatis (3x Pelanggaran Pindah Tab)'
      : result.violationsCount && result.violationsCount > 0
        ? `${result.violationsCount}x Peringatan Berpindah Tab`
        : 'Tertib (0 Pelanggaran)';

  const rows = [
    { label: 'Jumlah Soal Keseluruhan', value: `${totalSoal} Butir Soal` },
    { label: 'Jumlah Jawaban Benar', value: `${result.benar} Soal` },
    {
      label: 'Jumlah Jawaban Salah / Tidak Tepat',
      value: `${result.salah} Soal`,
    },
    {
      label: 'Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)',
      value: `${APP_CONFIG.KKTP}`,
    },
    { label: 'Integritas & Kedisiplinan Ujian', value: integritasText },
  ];

  doc.setFont('helvetica', 'normal');
  rows.forEach((row, idx) => {
    doc.setFillColor(
      idx % 2 === 0 ? 255 : 248,
      idx % 2 === 0 ? 255 : 250,
      idx % 2 === 0 ? 255 : 252
    );
    doc.rect(15, y, pageW - 30, 7.5, 'F');
    doc.rect(15, y, pageW - 30, 7.5, 'S');
    doc.text(row.label, 20, y + 5);
    doc.text(row.value, pageW - 45, y + 5, { align: 'right' });
    y += 7.5;
  });

  const isLulus =
    result.status === 'Lulus' || result.nilai >= APP_CONFIG.KKTP;
  doc.setFillColor(isLulus ? 240 : 254, isLulus ? 253 : 242, isLulus ? 244 : 242);
  doc.rect(15, y, pageW - 30, 10, 'F');
  doc.rect(15, y, pageW - 30, 10, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('NILAI AKHIR TES SUMATIF (Skala 0 - 100)', 20, y + 6.5);
  doc.setFontSize(13);
  doc.setTextColor(isLulus ? 22 : 185, isLulus ? 101 : 28, isLulus ? 52 : 28);
  doc.text(String(result.nilai), pageW - 45, y + 7, { align: 'right' });
  doc.setTextColor(0, 0, 0);
  y += 10;

  doc.setFillColor(241, 245, 249);
  doc.rect(15, y, pageW - 30, 9, 'F');
  doc.rect(15, y, pageW - 30, 9, 'S');
  doc.setFontSize(10);
  doc.text('Keterangan Kelulusan', 20, y + 6);
  doc.setTextColor(isLulus ? 22 : 185, isLulus ? 101 : 28, isLulus ? 52 : 28);
  doc.text(
    isLulus ? 'LULUS (Mencapai KKTP)' : 'BELUM LULUS (Perlu Remedial)',
    pageW - 45,
    y + 6,
    { align: 'right' }
  );
  doc.setTextColor(0, 0, 0);
  y += 14;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('B. Catatan Pembelajaran Guru Kelas:', 15, y);
  y += 4;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  const note = isLulus
    ? 'Selamat atas pencapaian yang memuaskan. Tingkatkan terus semangat belajar dan pemahaman konsep IPAS dalam kehidupan sehari-hari.'
    : 'Perlu bimbingan dan pengulangan materi terutama pada konsep soal kompleks dan pemecahan masalah (remedial). Tetap semangat belajar.';
  doc.text(note, 15, y, { maxWidth: pageW - 30 });
  y += 16;

  const sigY = Math.max(y, 220);
  const rightX = pageW - 65;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Mengetahui,', 20, sigY);
  doc.text('Orang Tua / Wali Siswa,', 20, sigY + 5);

  const today = formatTanggalIndonesia();
  doc.text(`Jembrana, ${today}`, rightX, sigY);
  doc.text('Guru Mata Pelajaran / Kelas VI,', rightX, sigY + 5);

  const lineY = sigY + 27;
  doc.line(20, lineY, 65, lineY);
  doc.text('( ......................................... )', 20, lineY + 4);

  doc.setFont('helvetica', 'bold');
  doc.text(APP_CONFIG.GURU, rightX, lineY - 1);
  doc.line(rightX, lineY, rightX + 48, lineY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`NIPPPK. ${APP_CONFIG.NIP_GURU}`, rightX, lineY + 4);

  const safeName = (result.nama || 'siswa').replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Hasil_Tes_Sumatif_${safeName}_Absen_${result.noAbsen}.pdf`);
}

export async function downloadQuestionPaperPdf(
  questions: Question[]
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = 16;

  const drawRunningHeader = () => {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `${APP_CONFIG.SEKOLAH} | Naskah Soal Tes Sumatif ${APP_CONFIG.MATA_PELAJARAN} Kelas ${APP_CONFIG.KELAS}`,
      pageW / 2,
      9,
      { align: 'center' }
    );
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 16;
      drawRunningHeader();
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PEMERINTAH KABUPATEN JEMBRANA', pageW / 2, y, { align: 'center' });
  y += 5;
  doc.text(APP_CONFIG.SEKOLAH.toUpperCase(), pageW / 2, y, { align: 'center' });
  y += 5;
  doc.setFontSize(13);
  doc.text('NASKAH SOAL TES SUMATIF SEMESTER', pageW / 2, y, {
    align: 'center',
  });
  y += 3;
  doc.setLineWidth(0.6);
  doc.line(15, y, pageW - 15, y);
  y += 6;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Mata Pelajaran : ${APP_CONFIG.MATA_PELAJARAN}`, 16, y);
  doc.text(`Kelas / Semester : Kelas ${APP_CONFIG.KELAS}`, 128, y);
  y += 4.5;
  doc.text(`Alokasi Waktu    : ${APP_CONFIG.ALOKASI_WAKTU}`, 128, y);
  const materiLines = doc.splitTextToSize(
    `Materi Pokok    : ${cleanPdfText(APP_CONFIG.MATERI)}`,
    108
  );
  doc.text(materiLines, 16, y);
  y += Math.max(1, materiLines.length) * 4.2 + 0.5;
  doc.text(`Kriteria KKTP   : ${APP_CONFIG.KKTP}`, 16, y);
  doc.text(`Jumlah Soal      : ${questions.length} Butir`, 128, y);
  y += 6;

  doc.setDrawColor(180, 180, 180);
  doc.setFillColor(245, 247, 250);
  doc.rect(15, y, pageW - 30, 11, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.text('PETUNJUK UMUM:', 18, y + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    '1. Tulislah identitas pada lembar jawaban. 2. Kerjakan soal dengan teliti dan jujur. 3. Periksa kembali jawaban sebelum dikirimkan.',
    18,
    y + 8,
    { maxWidth: pageW - 36 }
  );
  y += 16;

  const diagramMap = new Map<number, string>();
  for (const q of questions) {
    if (q.imageSvg) {
      const png = await svgToPngDataUrl(q.imageSvg);
      if (png) diagramMap.set(q.id, png);
    }
  }

  questions.forEach((q, idx) => {
    const imgData = diagramMap.get(q.id);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const questionLines = doc.splitTextToSize(
      cleanPdfText(q.text),
      pageW - 32
    );
    const optLinesList = (q.options || []).map((opt) =>
      doc.splitTextToSize(`${opt.id}. ${cleanPdfText(opt.text)}`, pageW - 36)
    );
    const stmtLinesList = (q.statements || []).map((st, sIdx) =>
      doc.splitTextToSize(
        `${sIdx + 1}. ${cleanPdfText(st.text)} [ Benar / Salah ]`,
        pageW - 36
      )
    );

    const estimatedH =
      8 +
      (imgData ? 38 : 0) +
      questionLines.length * 4.4 +
      optLinesList.reduce((acc, l) => acc + l.length * 4.2, 0) +
      stmtLinesList.reduce((acc, l) => acc + l.length * 4.2, 0) +
      6;

    ensureSpace(Math.min(estimatedH, 70));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`${idx + 1}.`, 15, y);
    doc.setFont('helvetica', 'normal');

    if (imgData) {
      ensureSpace(40);
      doc.addImage(imgData, 'PNG', 22, y - 2, 100, 35);
      y += 37;
    }

    doc.text(questionLines, 21, y);
    y += questionLines.length * 4.4 + 1.5;

    optLinesList.forEach((lines) => {
      ensureSpace(lines.length * 4.2 + 2);
      doc.text(lines, 23, y);
      y += lines.length * 4.2 + 1;
    });

    stmtLinesList.forEach((lines) => {
      ensureSpace(lines.length * 4.2 + 2);
      doc.text(lines, 23, y);
      y += lines.length * 4.2 + 1;
    });

    y += 3;
  });

  doc.save(
    `Naskah_Soal_Sumatif_${APP_CONFIG.MATA_PELAJARAN}_Kelas_${APP_CONFIG.KELAS}.pdf`
  );
}

export function downloadItemAnalysisPdf(
  results: ExamResult[],
  questions: Question[]
): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const contentW = pageW - 20;
  const { itemStats, allResponses } = computeItemAnalysis(results, questions);
  let y = 13;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PEMERINTAH KABUPATEN JEMBRANA', pageW / 2, y, { align: 'center' });
  y += 4.5;
  doc.text('DINAS PENDIDIKAN KEPEMUDAAN DAN OLAHRAGA', pageW / 2, y, {
    align: 'center',
  });
  y += 5.5;
  doc.setFontSize(13);
  doc.text(APP_CONFIG.SEKOLAH.toUpperCase(), pageW / 2, y, { align: 'center' });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(APP_CONFIG.ALAMAT_SEKOLAH, pageW / 2, y, { align: 'center' });
  y += 2.5;
  doc.setLineWidth(0.8);
  doc.line(10, y, pageW - 10, y);
  doc.setLineWidth(0.2);
  doc.line(10, y + 0.8, pageW - 10, y + 0.8);
  y += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    'LAPORAN ANALISIS BUTIR SOAL DAN MATRIKS RESPON SISWA',
    pageW / 2,
    y,
    { align: 'center' }
  );
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    cleanPdfText(
      `Mata Pelajaran: ${APP_CONFIG.MATA_PELAJARAN} • Materi: ${APP_CONFIG.MATERI} • Kelas ${APP_CONFIG.KELAS} • KKTP: ${APP_CONFIG.KKTP} • Total Siswa: ${results.length}`
    ),
    pageW / 2,
    y,
    { align: 'center' }
  );
  y += 6;

  const matrixAreaW = contentW - 95;
  const colW = Math.min(6.5, matrixAreaW / Math.max(1, questions.length));

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(30, 58, 138);
    doc.rect(10, topY, contentW, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    let x = 10;
    doc.text('No', x + 3.5, topY + 4.8, { align: 'center' });
    x += 7;
    doc.text('Absen', x + 5, topY + 4.8, { align: 'center' });
    x += 10;
    doc.text('Nama Siswa', x + 2, topY + 4.8);
    x += 38;
    doc.setFontSize(questions.length > 40 ? 5.2 : 6.8);
    questions.forEach((_, idx) => {
      doc.text(`S${idx + 1}`, x + colW / 2, topY + 4.8, { align: 'center' });
      x += colW;
    });
    doc.setFontSize(7);
    doc.text('Skor', x + 6, topY + 4.8, { align: 'center' });
    x += 12;
    doc.text('Nilai', x + 6, topY + 4.8, { align: 'center' });
    x += 12;
    doc.text('Status', x + 8, topY + 4.8, { align: 'center' });
    doc.setTextColor(0, 0, 0);
  };

  drawTableHeader(y);
  y += 7;

  results.forEach((res, rIdx) => {
    if (y + 6 > pageH - 45) {
      doc.addPage();
      y = 14;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('Lanjutan Matriks Respon Butir Soal Siswa:', 10, y - 2);
      drawTableHeader(y);
      y += 7;
    }

    const key = `${res.nama}_${res.noAbsen}_${res.timestamp}`;
    const respMap = allResponses.get(key) || {};
    const isLulus = res.status === 'Lulus' || res.nilai >= APP_CONFIG.KKTP;
    const isEven = rIdx % 2 === 0;

    doc.setFillColor(
      isEven ? 255 : 248,
      isEven ? 255 : 250,
      isEven ? 255 : 252
    );
    doc.rect(10, y, contentW, 5.8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(10, y, contentW, 5.8, 'S');

    let x = 10;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(30, 41, 59);
    doc.text(String(rIdx + 1), x + 3.5, y + 4.2, { align: 'center' });
    x += 7;
    doc.text(String(res.noAbsen || '-'), x + 5, y + 4.2, { align: 'center' });
    x += 10;
    const shortName =
      doc.splitTextToSize(res.nama || 'Siswa', 35)[0] || res.nama;
    doc.text(shortName, x + 2, y + 4.2);
    x += 38;

    questions.forEach((q) => {
      const resp = respMap[q.id];
      if (resp?.status === 'benar') {
        doc.setFillColor(220, 252, 231);
        doc.rect(x + 0.3, y + 0.5, colW - 0.6, 4.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(22, 101, 52);
        doc.text('1', x + colW / 2, y + 4.1, { align: 'center' });
      } else if (resp?.status === 'sebagian') {
        doc.setFillColor(254, 243, 199);
        doc.rect(x + 0.3, y + 0.5, colW - 0.6, 4.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(180, 83, 9);
        doc.text('½', x + colW / 2, y + 4.1, { align: 'center' });
      } else {
        doc.setFillColor(254, 226, 226);
        doc.rect(x + 0.3, y + 0.5, colW - 0.6, 4.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(185, 28, 28);
        doc.text('0', x + colW / 2, y + 4.1, { align: 'center' });
      }
      x += colW;
    });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(String(res.benar ?? 0), x + 6, y + 4.2, { align: 'center' });
    x += 12;
    doc.setTextColor(isLulus ? 22 : 185, isLulus ? 101 : 28, isLulus ? 52 : 28);
    doc.text(String(res.nilai ?? 0), x + 6, y + 4.2, { align: 'center' });
    x += 12;
    doc.text(isLulus ? 'Tuntas' : 'Remedial', x + 8, y + 4.2, {
      align: 'center',
    });
    y += 5.8;
  });

  const summaryRows = [
    {
      label: 'Kunci Jawaban',
      valGetter: (i: number) => getCorrectKeyLabel(questions[i]),
      bgColor: [241, 245, 249],
      textColor: [30, 41, 59],
    },
    {
      label: 'Jumlah Benar',
      valGetter: (i: number) => String(itemStats[i]?.correctCount ?? 0),
      bgColor: [236, 253, 245],
      textColor: [6, 95, 70],
    },
    {
      label: '% Ketercapaian',
      valGetter: (i: number) =>
        `${itemStats[i]?.persentaseKetercapaian ?? 0}%`,
      bgColor: [239, 246, 255],
      textColor: [29, 78, 216],
    },
    {
      label: 'Tingkat Kesukaran',
      valGetter: (i: number) => {
        const lvl = itemStats[i]?.klasifikasiKesukaran || 'Sedang';
        return lvl === 'Mudah' ? 'M' : lvl === 'Sedang' ? 'Sd' : 'Sk';
      },
      bgColor: [254, 242, 242],
      textColor: [153, 27, 27],
    },
    {
      label: 'Daya Pembeda (D)',
      valGetter: (i: number) => String(itemStats[i]?.dayaPembeda ?? 0),
      bgColor: [250, 245, 255],
      textColor: [107, 33, 168],
    },
  ];

  summaryRows.forEach((row) => {
    if (y + 5.5 > pageH - 35) {
      doc.addPage();
      y = 15;
    }
    doc.setFillColor(row.bgColor[0], row.bgColor[1], row.bgColor[2]);
    doc.rect(10, y, contentW, 5.2, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.rect(10, y, contentW, 5.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(row.textColor[0], row.textColor[1], row.textColor[2]);
    doc.text(row.label, 63, y + 3.8, { align: 'right' });

    let x = 65;
    questions.forEach((_, idx) => {
      doc.text(row.valGetter(idx), x + colW / 2, y + 3.8, { align: 'center' });
      x += colW;
    });
    y += 5.2;
  });

  if (y + 35 > pageH - 15) {
    doc.addPage();
    y = 18;
  } else {
    y += 8;
  }

  const today = formatTanggalIndonesia();
  const rightColX = pageW - 10 - 65;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Mengetahui,', 24, y);
  doc.text(`Kepala ${APP_CONFIG.SEKOLAH}`, 24, y + 4.5);

  doc.text(`${APP_CONFIG.KOTA}, ${today}`, rightColX, y);
  doc.text(`Guru Kelas ${APP_CONFIG.KELAS}`, rightColX, y + 4.5);

  const lineY = y + 20;
  doc.setFont('helvetica', 'bold');
  doc.text(APP_CONFIG.KEPALA_SEKOLAH, 24, lineY);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${APP_CONFIG.NIP_KEPALA_SEKOLAH}`, 24, lineY + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.text(APP_CONFIG.GURU, rightColX, lineY);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIPPPK. ${APP_CONFIG.NIP_GURU}`, rightColX, lineY + 4.5);

  doc.save(
    `Laporan_Analisis_Butir_Soal_Kelas_${APP_CONFIG.KELAS}_${new Date().toISOString().slice(0, 10)}.pdf`
  );
}
