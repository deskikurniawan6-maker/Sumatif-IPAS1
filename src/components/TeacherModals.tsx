import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { APP_CONFIG, GAS_MULTI_SUBJECT_SCRIPT } from '../config';
import { gasSyncService } from '../services/gasSync';
import type { DifficultyLevel, ExamResult, Question } from '../types';
import { downloadStudentResultPdf } from '../utils/pdfExport';

export function GasSettingsModal({
  isOpen,
  onClose,
  onOpenGasGuide,
  onDataSynced,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenGasGuide: () => void;
  onDataSynced: () => void;
}) {
  const [urlInput, setUrlInput] = useState(() => gasSyncService.getGasUrl());
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    success: boolean;
    text: string;
  } | null>(null);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    const res = await gasSyncService.testGasConnection(urlInput);
    setTesting(false);
    setStatusMsg({ success: res.success, text: res.message });
  };

  const handleSave = () => {
    gasSyncService.setGasUrl(urlInput);
    onDataSynced();
    onClose();
  };

  const handleReset = () => {
    gasSyncService.resetGasUrl();
    setUrlInput(APP_CONFIG.GOOGLE_APPS_SCRIPT_URL);
    setStatusMsg({
      success: true,
      text: 'URL dikembalikan ke konfigurasi bawaan sekolah.',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pengaturan Sinkronisasi Google Spreadsheet
              </h3>
              <p className="text-xs text-slate-500">
                Hubungkan aplikasi dengan Google Apps Script Web App (/exec)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700">
            URL Web App Google Apps Script (/exec)
          </label>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setStatusMsg(null);
            }}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
          />
          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
            >
              Reset ke Default Sekolah
            </button>
            <button
              type="button"
              onClick={onOpenGasGuide}
              className="text-blue-700 hover:text-blue-900 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Lihat Panduan &amp; Salin Skrip GAS</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
              statusMsg.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {statusMsg.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wifi className="w-3.5 h-3.5" />
            )}
            <span>{testing ? 'Menguji Koneksi...' : 'Uji Koneksi'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan URL</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GasGuideModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Panduan Google Apps Script Multi-Mapel
              </h3>
              <p className="text-xs text-slate-500">
                Sinkronisasi otomatis ke Google Spreadsheet sekolah
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto py-4 space-y-4 text-xs">
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 space-y-1.5 leading-relaxed">
            <p className="font-bold">Langkah Pemasangan (2 Menit):</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Buat Spreadsheet baru di{' '}
                <a
                  href="https://sheets.new"
                  target="_blank"
                  rel="noreferrer"
                  className="underline font-bold text-blue-700 inline-flex items-center gap-0.5"
                >
                  sheets.new
                  <ExternalLink className="w-3 h-3" />
                </a>
                .
              </li>
              <li>
                Buka menu <strong>Ekstensi (Extensions)</strong> →{' '}
                <strong>Apps Script</strong>.
              </li>
              <li>
                Hapus kode bawaan lalu tempel seluruh skrip di bawah ini dan klik Simpan.
              </li>
              <li>
                Klik <strong>Terapkan (Deploy)</strong> →{' '}
                <strong>Penerapan Baru (New Deployment)</strong> → pilih{' '}
                <strong>Aplikasi Web (Web App)</strong>.
              </li>
              <li>
                Atur <em>Who has access</em> menjadi{' '}
                <strong>Siapa saja (Anyone)</strong>, lalu salin URL{' '}
                <code>/exec</code> ke Pengaturan URL Spreadsheet.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">
                Kode Skrip Google Apps Script Multi-Mapel Terbaru:
              </span>
              <button
                id="btn-copy-gas-script"
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      GAS_MULTI_SUBJECT_SCRIPT
                    );
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Tersalin!' : 'Salin Skrip'}</span>
              </button>
            </div>
            <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-xl font-mono text-[11px] overflow-x-auto max-h-64 leading-normal border border-slate-800">
              {GAS_MULTI_SUBJECT_SCRIPT}
            </pre>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 flex justify-between items-center shrink-0">
          <span className="text-xs text-slate-500">
            Mendukung Asesmen Sumatif Kurikulum Merdeka.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

export function StudentDetailModal({
  result,
  isOpen,
  onClose,
}: {
  result: ExamResult | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen || !result) return null;
  const isLulus = result.status === 'Lulus' || result.nilai >= APP_CONFIG.KKTP;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isLulus
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Detail Hasil Tes Siswa
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {result.timestamp}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <span className="text-slate-500 block">Nama Lengkap</span>
            <span className="font-bold text-slate-900">{result.nama}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Nomor Absen / Kelas</span>
            <span className="font-bold text-slate-900 tabular-nums">
              Absen {result.noAbsen} · Kelas {result.kelas || APP_CONFIG.KELAS}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Tanggal Lahir</span>
            <span className="font-semibold text-slate-800">
              {result.tglLahir || '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Durasi Pengerjaan</span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {result.durasiPengerjaan || '-'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500 block">Benar</span>
            <span className="text-xl font-black text-emerald-700 tabular-nums">
              {result.benar}
            </span>
          </div>
          <div className="p-3 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500 block">Salah</span>
            <span className="text-xl font-black text-rose-700 tabular-nums">
              {result.salah}
            </span>
          </div>
          <div className="p-3 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500 block">Nilai Akhir</span>
            <span
              className={`text-xl font-black tabular-nums ${
                isLulus ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {result.nilai}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
          <span className="font-semibold text-slate-700">
            Integritas Pengerjaan
          </span>
          {result.submissionReason === 'violation_limit' ? (
            <span className="inline-flex items-center gap-1 font-bold text-rose-700">
              <ShieldAlert className="w-4 h-4" />
              <span>Auto-Submit (3x Pelanggaran)</span>
            </span>
          ) : result.violationsCount && result.violationsCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-bold text-amber-700 tabular-nums">
              <AlertTriangle className="w-4 h-4" />
              <span>{result.violationsCount}x Peringatan</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              <span>Tertib (0 Pelanggaran)</span>
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => downloadStudentResultPdf(result)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh PDF Hasil</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function DeleteConfirmModal({
  target,
  isDeleting,
  onClose,
  onConfirm,
}: {
  target: ExamResult | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Hapus Data Siswa?
            </h3>
            <p className="text-xs text-slate-500">
              Data akan dihapus dari lokal dan spreadsheet.
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-700 leading-relaxed">
          Anda yakin ingin menghapus hasil tes milik{' '}
          <strong>{target.nama}</strong> (Absen{' '}
          <span className="tabular-nums">{target.noAbsen}</span>, Nilai{' '}
          <span className="tabular-nums">{target.nilai}</span>)?
        </p>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            {isDeleting ? 'Menghapus...' : 'Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ClearAllConfirmModal({
  isOpen,
  totalCount,
  isDeleting,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  totalCount: number;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [confirmText, setConfirmText] = useState('');
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Hapus Semua Data Siswa?
            </h3>
            <p className="text-xs text-slate-500">
              Tindakan ini tidak dapat dibatalkan.
            </p>
          </div>
        </div>
        <p className="text-xs text-rose-900 leading-relaxed bg-rose-50 border border-rose-200 p-3 rounded-xl">
          Sebanyak <strong className="tabular-nums">{totalCount} data siswa</strong>{' '}
          akan dihapus permanen (header tabel Google Spreadsheet tetap dipertahankan).
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            Ketik kata{' '}
            <span className="text-rose-600 font-black tracking-wide">
              HAPUS
            </span>{' '}
            untuk konfirmasi:
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Ketik HAPUS di sini..."
            autoFocus
            className="w-full px-3 py-2 text-xs font-bold uppercase rounded-xl border border-slate-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-200 focus:outline-none placeholder:normal-case placeholder:font-normal"
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => {
              setConfirmText('');
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={
              isDeleting || confirmText.trim().toUpperCase() !== 'HAPUS'
            }
            onClick={() => {
              onConfirm();
              setConfirmText('');
            }}
            className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {isDeleting ? 'Menghapus...' : `Ya, Hapus Semua (${totalCount})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditQuestionModal({
  question,
  isOpen,
  onClose,
  onSave,
}: {
  question: Question | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: Question) => void;
}) {
  const [topic, setTopic] = useState(question?.topic || '');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    question?.difficulty || 'Mudah'
  );
  const [text, setText] = useState(question?.text || '');
  const [options, setOptions] = useState(question?.options || []);
  const [correctAnswer, setCorrectAnswer] = useState(
    typeof question?.correctAnswer === 'string' ? question.correctAnswer : 'A'
  );
  const [explanation, setExplanation] = useState(question?.explanation || '');

  if (!isOpen || !question) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...question,
      topic: topic.trim() || question.topic,
      difficulty,
      text: text.trim() || question.text,
      options,
      correctAnswer:
        question.type === 'pg' ? correctAnswer : question.correctAnswer,
      explanation: explanation.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 tabular-nums">
                Edit Butir Soal #{question.id}
              </h3>
              <p className="text-xs text-slate-500">
                Perubahan tersimpan langsung pada perangkat ini
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto py-4 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Topik / Materi Pokok
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Tingkat Kesukaran
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as DifficultyLevel)
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
              >
                <option value="Mudah">Mudah</option>
                <option value="Sedang">Sedang</option>
                <option value="Sukar">Sukar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Teks Pertanyaan
            </label>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
              required
            />
          </div>

          {question.type === 'pg' && options.length > 0 && (
            <div className="space-y-2">
              <label className="block font-bold text-slate-700">
                Pilihan Jawaban &amp; Kunci
              </label>
              {options.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctKey"
                    checked={correctAnswer === opt.id}
                    onChange={() => setCorrectAnswer(opt.id)}
                    className="w-4 h-4 text-blue-700 cursor-pointer"
                    title={`Jadikan ${opt.id} sebagai kunci jawaban`}
                  />
                  <span className="font-bold text-slate-700 w-5">
                    {opt.id}.
                  </span>
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, text: val } : o))
                      );
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    required
                  />
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Pembahasan
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ResetQuestionsConfirmModal({
  isOpen,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Kembalikan Bank Soal Standar?
            </h3>
            <p className="text-xs text-slate-500">
              Seluruh perubahan edit soal akan dikembalikan ke 50 butir asli.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl cursor-pointer"
          >
            Ya, Reset Soal
          </button>
        </div>
      </div>
    </div>
  );
}
