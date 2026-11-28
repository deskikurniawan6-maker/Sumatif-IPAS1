import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import { gasSyncService } from '../services/gasSync';
import type { ExamResult, Question } from '../types';
import { exportResultsToExcel } from '../utils/excelExport';
import { downloadStudentResultPdf } from '../utils/pdfExport';
import TeacherBlueprintTab from './TeacherBlueprintTab';
import TeacherItemAnalysisTab from './TeacherItemAnalysisTab';
import {
  ClearAllConfirmModal,
  DeleteConfirmModal,
  EditQuestionModal,
  GasGuideModal,
  GasSettingsModal,
  ResetQuestionsConfirmModal,
  StudentDetailModal,
} from './TeacherModals';
import TeacherQuestionBankTab from './TeacherQuestionBankTab';

interface TeacherPanelProps {
  questions: Question[];
  onUpdateQuestion: (updated: Question) => void;
  onResetQuestions: () => void;
  allowReview: boolean;
  onToggleAllowReview: (val: boolean) => void;
  strictSecurityMode: boolean;
  onToggleStrictSecurityMode: (val: boolean) => void;
}

type TeacherTab = 'rekap' | 'analisis' | 'kisi-kisi' | 'soal';

export default function TeacherPanel({
  questions,
  onUpdateQuestion,
  onResetQuestions,
  allowReview,
  onToggleAllowReview,
  strictSecurityMode,
  onToggleStrictSecurityMode,
}: TeacherPanelProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('rekap');
  const [results, setResults] = useState<ExamResult[]>(() =>
    gasSyncService.getLocalExamResults()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [liveSyncEnabled, setLiveSyncEnabled] = useState(true);
  const [liveToast, setLiveToast] = useState<{
    count: number;
    name: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [mapelFilter, setMapelFilter] = useState('Semua');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [showGasSettings, setShowGasSettings] = useState(false);
  const [showGasGuide, setShowGasGuide] = useState(false);
  const [detailResult, setDetailResult] = useState<ExamResult | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamResult | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [editQuestion, setEditQuestion] = useState<Question | null>(null);
  const [showResetQuestionsModal, setShowResetQuestionsModal] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setFetchError(null);
    try {
      const data = await gasSyncService.fetchExamResults();
      setResults(data);
      setLastSyncedAt(new Date().toLocaleTimeString('id-ID'));
    } catch (err) {
      setFetchError(
        (err as Error).message ||
          'Gagal memuat data dari Google Spreadsheet. Menampilkan data tersimpan lokal.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useEffect(() => {
    const onSubmitted = (e: Event) => {
      const detail = (e as CustomEvent<ExamResult>).detail;
      if (detail) {
        setLiveToast({ count: 1, name: detail.nama });
        loadData(true);
      }
    };
    window.addEventListener('sd3_exam_submitted', onSubmitted);

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel('sd3_exam_sync_channel');
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'NEW_SUBMISSION') {
          setLiveToast({ count: 1, name: ev.data.studentName || 'Siswa' });
          loadData(true);
        } else if (
          ev.data?.type === 'DATA_DELETED' ||
          ev.data?.type === 'DATA_CLEARED'
        ) {
          loadData(true);
        }
      };
    }

    return () => {
      window.removeEventListener('sd3_exam_submitted', onSubmitted);
      if (channel) channel.close();
    };
  }, [loadData]);

  useEffect(() => {
    if (!liveSyncEnabled) return;
    const timer = setInterval(() => {
      loadData(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [liveSyncEnabled, loadData]);

  const mapelOptions = useMemo(() => {
    const set = new Set<string>();
    results.forEach((r) => {
      set.add(r.mataPelajaran || APP_CONFIG.MATA_PELAJARAN);
    });
    return Array.from(set);
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const d = dateFilter.trim().toLowerCase();
    return results.filter((res) => {
      const matchName =
        !q ||
        res.nama.toLowerCase().includes(q) ||
        String(res.noAbsen).toLowerCase().includes(q);
      const mapel = res.mataPelajaran || APP_CONFIG.MATA_PELAJARAN;
      const matchMapel = mapelFilter === 'Semua' || mapel === mapelFilter;
      const kelas = res.kelas || APP_CONFIG.KELAS;
      const matchKelas = kelasFilter === 'Semua' || kelas === kelasFilter;
      const isLulus = res.status === 'Lulus' || res.nilai >= APP_CONFIG.KKTP;
      const matchStatus =
        statusFilter === 'Semua' ||
        (statusFilter === 'Lulus' && isLulus) ||
        (statusFilter === 'Belum Lulus' && !isLulus);
      const matchDate = !d || (res.timestamp || '').toLowerCase().includes(d);
      return (
        matchName && matchMapel && matchKelas && matchStatus && matchDate
      );
    });
  }, [
    results,
    searchQuery,
    mapelFilter,
    kelasFilter,
    statusFilter,
    dateFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / 15));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedResults = useMemo(
    () => filteredResults.slice((safePage - 1) * 15, safePage * 15),
    [filteredResults, safePage]
  );

  const stats = useMemo(() => {
    const total = results.length;
    const lulus = results.filter(
      (r) => r.status === 'Lulus' || r.nilai >= APP_CONFIG.KKTP
    ).length;
    const belumLulus = total - lulus;
    const rataRata =
      total > 0
        ? Math.round(
            (results.reduce((acc, r) => acc + (Number(r.nilai) || 0), 0) /
              total) *
              10
          ) / 10
        : 0;
    return { total, lulus, belumLulus, rataRata };
  }, [results]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await gasSyncService.deleteExamResult(
        deleteTarget.timestamp || deleteTarget.id,
        deleteTarget.nama,
        deleteTarget.mataPelajaran
      );
      setDeleteTarget(null);
      await loadData(true);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setIsClearingAll(true);
    try {
      await gasSyncService.clearAllExamResults(false);
      setShowClearAllModal(false);
      await loadData(true);
    } finally {
      setIsClearingAll(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-700">
              {APP_CONFIG.SEKOLAH} · Guru Kelas {APP_CONFIG.KELAS}:{' '}
              {APP_CONFIG.GURU}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Panel Manajemen Guru &amp; Rekap Nilai
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              id="btn-export-excel"
              type="button"
              onClick={() => exportResultsToExcel(results, questions)}
              disabled={results.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Excel (.xlsx)</span>
            </button>

            <button
              id="btn-gas-settings"
              type="button"
              onClick={() => setShowGasSettings(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Pengaturan Spreadsheet</span>
            </button>

            <button
              id="btn-clear-all"
              type="button"
              disabled={results.length === 0}
              onClick={() => setShowClearAllModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>Kosongkan Data</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowReview}
                onChange={(e) => onToggleAllowReview(e.target.checked)}
                className="w-4 h-4 text-blue-700 rounded border-slate-300 cursor-pointer"
              />
              <span className="font-semibold text-slate-700">
                Izinkan siswa melihat pembahasan setelah selesai
              </span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={strictSecurityMode}
                onChange={(e) => onToggleStrictSecurityMode(e.target.checked)}
                className="w-4 h-4 text-blue-700 rounded border-slate-300 cursor-pointer"
              />
              <span className="font-semibold text-slate-700">
                Mode Keamanan Ketat (Layar Penuh &amp; Anti-Pindah Tab)
              </span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-toggle-live-sync"
              type="button"
              onClick={() => setLiveSyncEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold rounded-xl border transition-colors cursor-pointer ${
                liveSyncEnabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <span>
                {liveSyncEnabled
                  ? 'Sinkronisasi Otomatis: Aktif'
                  : 'Sinkronisasi Otomatis: Dijeda'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => loadData(false)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-300 transition-colors cursor-pointer"
              title={
                lastSyncedAt
                  ? `Terakhir dimuat: ${lastSyncedAt}`
                  : 'Muat ulang data'
              }
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Total Peserta Ujian
            </span>
            <span className="text-2xl font-black text-slate-900 block tabular-nums">
              {stats.total} Siswa
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Tuntas (Nilai ≥ {APP_CONFIG.KKTP})
            </span>
            <span className="text-2xl font-black text-emerald-700 block tabular-nums">
              {stats.lulus} Siswa
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Perlu Remedial
            </span>
            <span className="text-2xl font-black text-amber-700 block tabular-nums">
              {stats.belumLulus} Siswa
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 block">
              Rata-Rata Kelas
            </span>
            <span className="text-2xl font-black text-slate-900 block tabular-nums">
              {stats.rataRata}
            </span>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-6 px-4 pt-3 bg-white rounded-t-2xl border border-b-0 border-slate-200 overflow-x-auto text-xs sm:text-sm font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('rekap')}
            className={`pb-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'rekap'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span className="tabular-nums">
              Rekap Nilai Siswa ({results.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analisis')}
            className={`pb-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'analisis'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Analisis Butir Soal</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kisi-kisi')}
            className={`pb-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'kisi-kisi'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Kisi-Kisi Penulisan Soal</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('soal')}
            className={`pb-3 border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'soal'
                ? 'border-blue-700 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span className="tabular-nums">
              Bank Soal &amp; Pembahasan ({questions.length})
            </span>
          </button>
        </div>

        {activeTab === 'rekap' && (
          <div className="bg-white rounded-b-2xl p-6 border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama siswa..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              <select
                value={mapelFilter}
                onChange={(e) => {
                  setMapelFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-blue-200 bg-blue-50/50 text-blue-900 focus:ring-2 focus:ring-blue-600 focus:outline-none font-bold"
              >
                <option value="Semua">Semua Mapel</option>
                {mapelOptions.map((m) => (
                  <option key={m} value={m}>
                    Mapel: {m}
                  </option>
                ))}
              </select>

              <select
                value={kelasFilter}
                onChange={(e) => {
                  setKelasFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none font-medium"
              >
                <option value="Semua">Semua Kelas</option>
                <option value="VI">Kelas VI</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none font-medium"
              >
                <option value="Semua">Semua Status</option>
                <option value="Lulus">Lulus</option>
                <option value="Belum Lulus">Belum Lulus</option>
              </select>

              <input
                type="text"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Filter tanggal (cth: 2026)..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            {fetchError && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>{fetchError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGasSettings(true)}
                  className="px-3 py-1.5 bg-blue-700 text-white font-bold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer text-xs shrink-0"
                >
                  Atur URL GAS
                </button>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th className="py-3 px-3">Waktu Submit</th>
                    <th className="py-3 px-3">Nama Siswa</th>
                    <th className="py-3 px-3">Mapel</th>
                    <th className="py-3 px-3">Kelas</th>
                    <th className="py-3 px-3 text-center">Absen</th>
                    <th className="py-3 px-3 text-center">Benar</th>
                    <th className="py-3 px-3 text-center">Salah</th>
                    <th className="py-3 px-3 text-center">Nilai</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Integritas</th>
                    <th className="py-3 px-3 text-center w-32">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {isLoading ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="py-12 text-center text-slate-500"
                      >
                        <div className="inline-flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-blue-700" />
                          <span>
                            Mengambil data dari Google Spreadsheet...
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedResults.length === 0 ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="py-12 text-center text-slate-500"
                      >
                        <div className="max-w-xs mx-auto space-y-1">
                          <p className="font-semibold text-slate-700">
                            {results.length === 0
                              ? 'Belum ada data nilai di Google Spreadsheet.'
                              : 'Tidak ada data siswa yang cocok dengan filter pencarian.'}
                          </p>
                          <p className="text-xs text-slate-400">
                            {results.length === 0
                              ? 'Data dari siswa akan otomatis tercatat di sini setelah pengerjaan tes selesai.'
                              : 'Silakan sesuaikan kata kunci pencarian atau filter Anda.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedResults.map((res, idx) => {
                      const rowNum = (safePage - 1) * 15 + idx + 1;
                      const isLulus =
                        res.status === 'Lulus' || res.nilai >= APP_CONFIG.KKTP;
                      return (
                        <tr
                          key={res.id || `${res.timestamp}-${res.nama}-${idx}`}
                          className="hover:bg-slate-50 transition-colors"
                        >
                          <td className="py-3 px-3 text-center font-mono text-slate-500 tabular-nums">
                            {rowNum}
                          </td>
                          <td className="py-3 px-3 text-slate-600 font-mono text-[11px] whitespace-nowrap tabular-nums">
                            {res.timestamp}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900">
                            {res.nama}
                          </td>
                          <td className="py-3 px-3 font-semibold text-blue-700">
                            {res.mataPelajaran || APP_CONFIG.MATA_PELAJARAN}
                          </td>
                          <td className="py-3 px-3 text-slate-700 font-medium">
                            {res.kelas || APP_CONFIG.KELAS}
                          </td>
                          <td className="py-3 px-3 text-center font-mono text-slate-700 font-semibold tabular-nums">
                            {res.noAbsen}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                            {res.benar}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-rose-700 tabular-nums">
                            {res.salah}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`font-black text-sm tabular-nums ${
                                isLulus ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {res.nilai}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center font-bold">
                            <span
                              className={
                                isLulus ? 'text-emerald-700' : 'text-amber-700'
                              }
                            >
                              {res.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            {res.submissionReason === 'violation_limit' ? (
                              <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                                <ShieldAlert className="w-3.5 h-3.5" />
                                <span>3x Auto-Submit</span>
                              </span>
                            ) : res.violationsCount &&
                              res.violationsCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-bold tabular-nums">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>{res.violationsCount}x Peringatan</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Tertib</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                id={`btn-detail-${idx}`}
                                type="button"
                                onClick={() => setDetailResult(res)}
                                className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                title="Lihat Detail Hasil"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                id={`btn-download-pdf-${idx}`}
                                type="button"
                                onClick={() => downloadStudentResultPdf(res)}
                                className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                title="Download PDF Lembar Hasil"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                id={`btn-delete-${idx}`}
                                type="button"
                                onClick={() => setDeleteTarget(res)}
                                className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Hapus Data Siswa"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-3 text-xs text-slate-600">
                <span className="tabular-nums">
                  Menampilkan {(safePage - 1) * 15 + 1} -{' '}
                  {Math.min(safePage * 15, filteredResults.length)} dari{' '}
                  {filteredResults.length} data
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="p-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-bold text-slate-800 tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={safePage === totalPages}
                    className="p-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'analisis' && (
          <div className="bg-white rounded-b-2xl p-6 border border-slate-200">
            <TeacherItemAnalysisTab results={results} questions={questions} />
          </div>
        )}

        {activeTab === 'kisi-kisi' && (
          <div className="bg-white rounded-b-2xl p-6 border border-slate-200">
            <TeacherBlueprintTab questions={questions} />
          </div>
        )}

        {activeTab === 'soal' && (
          <div className="bg-white rounded-b-2xl p-6 border border-slate-200">
            <TeacherQuestionBankTab
              questions={questions}
              onEditQuestion={(q) => setEditQuestion(q)}
              onRequestResetQuestions={() => setShowResetQuestionsModal(true)}
            />
          </div>
        )}
      </div>

      <GasSettingsModal
        isOpen={showGasSettings}
        onClose={() => setShowGasSettings(false)}
        onOpenGasGuide={() => setShowGasGuide(true)}
        onDataSynced={() => loadData(false)}
      />
      <GasGuideModal
        isOpen={showGasGuide}
        onClose={() => setShowGasGuide(false)}
      />
      <StudentDetailModal
        result={detailResult}
        isOpen={!!detailResult}
        onClose={() => setDetailResult(null)}
      />
      <DeleteConfirmModal
        target={deleteTarget}
        isDeleting={isDeleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
      <ClearAllConfirmModal
        isOpen={showClearAllModal}
        totalCount={results.length}
        isDeleting={isClearingAll}
        onClose={() => setShowClearAllModal(false)}
        onConfirm={handleConfirmClearAll}
      />
      <EditQuestionModal
        key={editQuestion?.id || 'edit-none'}
        question={editQuestion}
        isOpen={!!editQuestion}
        onClose={() => setEditQuestion(null)}
        onSave={(updated) => {
          onUpdateQuestion(updated);
          setEditQuestion(null);
        }}
      />
      <ResetQuestionsConfirmModal
        isOpen={showResetQuestionsModal}
        onClose={() => setShowResetQuestionsModal(false)}
        onConfirm={onResetQuestions}
      />

      {liveToast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm">
          <div className="bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-400">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <div className="text-left flex-1 min-w-0">
              <p className="text-xs font-extrabold">
                Jawaban Siswa Masuk (+{liveToast.count} Data Baru)
              </p>
              <p className="text-xs opacity-90 truncate">
                <span className="font-bold underline">{liveToast.name}</span>{' '}
                baru saja menyelesaikan ujian. Rekap otomatis diperbarui.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-white hover:text-emerald-100 font-bold cursor-pointer px-1"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
