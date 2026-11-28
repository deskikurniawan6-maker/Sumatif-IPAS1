import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import type { ExamResult, ItemStat, Question } from '../types';
import {
  computeItemAnalysis,
  computeStudentDiagnostic,
  getResultKey,
} from '../utils/analytics';
import { exportItemMatrixToExcel } from '../utils/excelExport';
import { downloadItemAnalysisPdf } from '../utils/pdfExport';

interface TeacherItemAnalysisTabProps {
  results: ExamResult[];
  questions: Question[];
}

export default function TeacherItemAnalysisTab({
  results,
  questions,
}: TeacherItemAnalysisTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'Semua' | 'Tuntas' | 'Remedial'
  >('Semua');
  const [selectedStudent, setSelectedStudent] = useState<ExamResult | null>(
    null
  );
  const [selectedItem, setSelectedItem] = useState<ItemStat | null>(null);
  const [isPdfBusy, setIsPdfBusy] = useState(false);

  const { itemStats, allResponses } = useMemo(
    () => computeItemAnalysis(results, questions),
    [results, questions]
  );

  const summary = useMemo(() => {
    const avgKetercapaian =
      itemStats.length > 0
        ? Math.round(
            itemStats.reduce((acc, s) => acc + s.persentaseKetercapaian, 0) /
              itemStats.length
          )
        : 0;
    const mudahCount = itemStats.filter(
      (s) => s.klasifikasiKesukaran === 'Mudah'
    ).length;
    const sedangCount = itemStats.filter(
      (s) => s.klasifikasiKesukaran === 'Sedang'
    ).length;
    const sukarCount = itemStats.filter(
      (s) => s.klasifikasiKesukaran === 'Sukar'
    ).length;
    const sorted = [...itemStats].sort(
      (a, b) => a.persentaseKetercapaian - b.persentaseKetercapaian
    );
    return {
      avgKetercapaian,
      mudahCount,
      sedangCount,
      sukarCount,
      hardest: sorted[0] || null,
      easiest: sorted[sorted.length - 1] || null,
    };
  }, [itemStats]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return results.filter((res) => {
      const matchQuery =
        !q ||
        res.nama.toLowerCase().includes(q) ||
        String(res.noAbsen).toLowerCase().includes(q);
      const isTuntas = res.status === 'Lulus' || res.nilai >= APP_CONFIG.KKTP;
      return (
        matchQuery &&
        (statusFilter === 'Semua' ||
          (statusFilter === 'Tuntas' && isTuntas) ||
          (statusFilter === 'Remedial' && !isTuntas))
      );
    });
  }, [results, searchQuery, statusFilter]);

  const selectedDiagnostic = useMemo(() => {
    if (!selectedStudent) return null;
    const resp = allResponses.get(getResultKey(selectedStudent)) || {};
    return computeStudentDiagnostic(selectedStudent, questions, resp);
  }, [selectedStudent, questions, allResponses]);

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
            Matriks Analisis Butir Soal &amp; Respon Siswa
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            Evaluasi tingkat kesukaran empiris, daya pembeda (D), dan pemetaan remedial per siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            id="btn-export-matriks-xlsx"
            type="button"
            onClick={() =>
              exportItemMatrixToExcel(
                results,
                questions,
                itemStats,
                allResponses
              )
            }
            disabled={results.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Matriks (Excel .xlsx)</span>
          </button>
          <button
            id="btn-download-analisis-pdf"
            type="button"
            onClick={() => {
              setIsPdfBusy(true);
              try {
                downloadItemAnalysisPdf(results, questions);
              } finally {
                setIsPdfBusy(false);
              }
            }}
            disabled={results.length === 0 || isPdfBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-blue-700" />
            <span>
              {isPdfBusy ? 'Menyiapkan PDF...' : 'Unduh Laporan (PDF)'}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Rata-rata Ketercapaian
            </span>
            <span className="text-2xl font-black text-slate-900 block tabular-nums">
              {summary.avgKetercapaian}%
            </span>
            <span className="text-xs text-blue-700 font-medium">
              Daya serap klasikal
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Klasifikasi Butir Soal
            </span>
            <span className="text-lg font-black text-slate-900 block tabular-nums">
              {summary.mudahCount}M · {summary.sedangCount}Sd ·{' '}
              {summary.sukarCount}Sk
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Mudah · Sedang · Sukar
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-500 block">
              Soal Tersukar
            </span>
            <span className="text-xl font-black text-amber-700 block tabular-nums">
              {summary.hardest
                ? `No. ${summary.hardest.questionNumber} (${summary.hardest.persentaseKetercapaian}%)`
                : '-'}
            </span>
            <span className="text-xs text-slate-500 truncate block">
              {summary.hardest?.topic || 'Belum ada data'}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-500 block">
              Soal Termudah
            </span>
            <span className="text-xl font-black text-indigo-700 block tabular-nums">
              {summary.easiest
                ? `No. ${summary.easiest.questionNumber} (${summary.easiest.persentaseKetercapaian}%)`
                : '-'}
            </span>
            <span className="text-xs text-slate-500 truncate block">
              {summary.easiest?.topic || 'Belum ada data'}
            </span>
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="p-10 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
          Belum ada data respon siswa untuk dianalisis. Analisis butir soal akan otomatis tersedia setelah minimal 1 siswa menyelesaikan ujian.
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              1. Statistik Validitas &amp; Tingkat Kesukaran per Butir Soal (50 Butir)
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-96">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-14">No</th>
                    <th className="py-2.5 px-3">Topik &amp; Elemen</th>
                    <th className="py-2.5 px-3 text-center">Level</th>
                    <th className="py-2.5 px-3 text-center">Kunci</th>
                    <th className="py-2.5 px-3 text-center">Benar</th>
                    <th className="py-2.5 px-3 text-center">Salah</th>
                    <th className="py-2.5 px-3 text-center">Ketercapaian</th>
                    <th className="py-2.5 px-3 text-center">Kesukaran</th>
                    <th className="py-2.5 px-3 text-center">Daya Pembeda</th>
                    <th className="py-2.5 px-3 text-center">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {itemStats.map((stat) => (
                    <tr
                      key={stat.questionId}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700 tabular-nums">
                        S{stat.questionNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900">
                          {stat.topic}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {stat.elemen}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-700">
                        {stat.levelKognitif}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                        {stat.kunciJawaban}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-emerald-700 tabular-nums">
                        {stat.correctCount}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-rose-700 tabular-nums">
                        {stat.wrongCount}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-900 tabular-nums">
                        {stat.persentaseKetercapaian}%
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold">
                        <span
                          className={
                            stat.klasifikasiKesukaran === 'Mudah'
                              ? 'text-emerald-700'
                              : stat.klasifikasiKesukaran === 'Sukar'
                                ? 'text-rose-700'
                                : 'text-blue-700'
                          }
                        >
                          {stat.klasifikasiKesukaran}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        <span className="font-mono font-bold text-slate-800">
                          {stat.dayaPembeda}
                        </span>
                        <span className="block text-[10px] text-slate-500">
                          {stat.dayaPembedaLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedItem(stat)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                          title="Lihat detail butir soal"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-slate-900">
                2. Diagnostik Individual &amp; Rekomendasi Remedial Siswa
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama / absen..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as 'Semua' | 'Tuntas' | 'Remedial'
                    )
                  }
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Tuntas">Tuntas (≥ {APP_CONFIG.KKTP})</option>
                  <option value="Remedial">
                    Remedial (&lt; {APP_CONFIG.KKTP})
                  </option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredStudents.map((stu) => {
                const isTuntas =
                  stu.status === 'Lulus' || stu.nilai >= APP_CONFIG.KKTP;
                return (
                  <button
                    key={getResultKey(stu)}
                    type="button"
                    onClick={() => setSelectedStudent(stu)}
                    className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {stu.nama}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Absen {stu.noAbsen} · Kelas {stu.kelas || APP_CONFIG.KELAS}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-black tabular-nums ${
                          isTuntas ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {stu.nilai}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span
                        className={`font-semibold ${
                          isTuntas ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isTuntas ? 'Tuntas (Pengayaan)' : 'Perlu Remedial'}
                      </span>
                      <span className="text-blue-700 font-semibold inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>Lihat Diagnostik</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-base font-bold text-slate-900 tabular-nums">
                  Detail Butir Soal S{selectedItem.questionNumber}
                </h4>
                <p className="text-xs text-slate-500">
                  {selectedItem.topic} · {selectedItem.elemen}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">
              {questions[selectedItem.questionNumber - 1]?.text}
            </p>
            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Ketercapaian</span>
                <span className="font-black text-base text-blue-700 tabular-nums">
                  {selectedItem.persentaseKetercapaian}%
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Kesukaran</span>
                <span className="font-bold text-sm text-slate-900">
                  {selectedItem.klasifikasiKesukaran}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Daya Pembeda</span>
                <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                  {selectedItem.dayaPembeda}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-slate-700">
              <strong className="text-blue-900 block mb-0.5">
                Kunci: {selectedItem.kunciJawaban}
              </strong>
              <p>{questions[selectedItem.questionNumber - 1]?.explanation}</p>
            </div>
          </div>
        </div>
      )}

      {selectedDiagnostic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Diagnostik Pembelajaran: {selectedDiagnostic.result.nama}
                </h4>
                <p className="text-xs text-slate-500 tabular-nums">
                  Nilai: {selectedDiagnostic.nilaiAkhir} ·{' '}
                  {selectedDiagnostic.isLulus
                    ? 'Lulus KKTP'
                    : 'Memerlukan Remedial'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-bold text-slate-900">
                  Rekomendasi Tindak Lanjut Guru:
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-700 leading-relaxed">
                  {selectedDiagnostic.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>

              {selectedDiagnostic.weakTopics.length > 0 && (
                <div className="space-y-2">
                  <p className="font-bold text-slate-900">
                    Pemetaan Topik yang Perlu Dikuatkan:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedDiagnostic.weakTopics.map((wt) => (
                      <div
                        key={wt.topic}
                        className="p-3 rounded-xl border border-amber-200 bg-amber-50/70"
                      >
                        <p className="font-bold text-amber-950">{wt.topic}</p>
                        <p className="text-[11px] text-amber-800 mt-0.5 tabular-nums">
                          Nomor Soal: {wt.wrongQuestions.join(', ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
