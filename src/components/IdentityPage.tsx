import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Hash,
  Maximize2,
  ShieldAlert,
  User,
} from 'lucide-react';
import { APP_CONFIG, BULAN_INDONESIA } from '../config';
import type { StudentIdentity } from '../types';
import { enterFullscreen } from '../utils/fullscreen';

interface IdentityPageProps {
  onStartExam: (identity: StudentIdentity) => void;
  initialIdentity?: StudentIdentity;
  strictSecurityMode?: boolean;
}

export default function IdentityPage({
  onStartExam,
  initialIdentity,
  strictSecurityMode = true,
}: IdentityPageProps) {
  const [nama, setNama] = useState(initialIdentity?.nama || '');
  const [noAbsen, setNoAbsen] = useState(initialIdentity?.noAbsen || '');
  const [hari, setHari] = useState(initialIdentity?.tglLahir?.hari || '');
  const [bulan, setBulan] = useState(initialIdentity?.tglLahir?.bulan || '');
  const [tahun, setTahun] = useState(initialIdentity?.tglLahir?.tahun || '');
  const [error, setError] = useState('');

  const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 10 }, (_, i) =>
    String(currentYear - 16 + i)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nama.trim();
    const trimmedAbsen = noAbsen.trim();

    if (trimmedName.length < 3) {
      setError('Mohon masukkan nama lengkap Anda dengan benar (minimal 3 huruf).');
      return;
    }
    if (!trimmedAbsen || Number(trimmedAbsen) <= 0) {
      setError('Mohon masukkan nomor absen yang valid.');
      return;
    }
    if (!hari || !bulan || !tahun) {
      setError('Mohon lengkapi tanggal, bulan, dan tahun lahir Anda.');
      return;
    }

    setError('');
    if (strictSecurityMode) {
      await enterFullscreen();
    }
    onStartExam({
      nama: trimmedName,
      noAbsen: trimmedAbsen,
      tglLahir: { hari, bulan, tahun },
    });
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6">
      <div className="text-center mb-8 space-y-2">
        <p className="text-xs font-semibold text-blue-700 tracking-wide">
          {APP_CONFIG.SEKOLAH} · Kelas {APP_CONFIG.KELAS} · Tahun Ajaran
          2025/2026
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
          Tes Sumatif {APP_CONFIG.MATA_PELAJARAN}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl mx-auto">
          Materi Pokok: <span className="font-semibold text-slate-800">{APP_CONFIG.MATERI}</span>. Lengkapi identitas Anda dengan benar sebelum memulai pengerjaan soal.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-5 mb-6 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Formulir Identitas Peserta Didik
                </h2>
                <p className="text-xs text-slate-500">
                  Data identitas akan tercatat otomatis pada Lembar Hasil dan Rekap Nilai Sekolah
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form id="identity-form" onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="input-nama"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Nama Lengkap Siswa
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="input-nama"
                    type="text"
                    value={nama}
                    onChange={(e) => {
                      setNama(e.target.value);
                      setError('');
                    }}
                    placeholder="Contoh: Ni Putu Ayu Lestari"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="input-absen"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Nomor Absen
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="input-absen"
                    type="number"
                    min={1}
                    max={60}
                    value={noAbsen}
                    onChange={(e) => {
                      setNoAbsen(e.target.value);
                      setError('');
                    }}
                    placeholder="Contoh: 12"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 tabular-nums"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Lahir
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      aria-label="Tanggal lahir"
                      value={hari}
                      onChange={(e) => {
                        setHari(e.target.value);
                        setError('');
                      }}
                      className="w-full pl-8 pr-2 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 tabular-nums"
                      required
                    >
                      <option value="">Tgl</option>
                      {days.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <select
                    aria-label="Bulan lahir"
                    value={bulan}
                    onChange={(e) => {
                      setBulan(e.target.value);
                      setError('');
                    }}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    required
                  >
                    <option value="">Bulan</option>
                    {BULAN_INDONESIA.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Tahun lahir"
                    value={tahun}
                    onChange={(e) => {
                      setTahun(e.target.value);
                      setError('');
                    }}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 tabular-nums"
                    required
                  >
                    <option value="">Tahun</option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  id="btn-start-exam"
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Mulai Kerjakan Tes Sumatif</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Guru Pengampu: {APP_CONFIG.GURU}</span>
            <span className="tabular-nums">KKTP Minimal: {APP_CONFIG.KKTP}</span>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-900/60 text-blue-300 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Ketentuan Evaluasi
                </h3>
                <p className="text-xs text-slate-400">
                  50 Butir Soal Pilihan Ganda · Alokasi Waktu: {APP_CONFIG.ALOKASI_WAKTU}
                </p>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Seluruh 50 soal wajib dijawab sebelum jawaban dikirimkan ke server.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) adalah nilai minimal{' '}
                  <strong className="text-white tabular-nums">{APP_CONFIG.KKTP}</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Nilai dan lembar hasil resmi dalam format PDF langsung tersedia setelah pengiriman.
                </span>
              </li>
            </ul>
          </div>

          {strictSecurityMode && (
            <div className="bg-rose-950 text-rose-50 rounded-2xl p-6 border border-rose-900 space-y-3 flex-1">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-900 text-rose-200 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold tracking-wide text-rose-200">
                    Protokol Integritas &amp; Keamanan Ujian
                  </h3>
                  <p className="text-xs text-rose-200/80">
                    Pengawasan otomatis aktif
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-rose-100 leading-relaxed">
                <p className="flex items-start gap-2 bg-rose-900/40 p-2.5 rounded-xl border border-rose-800/50">
                  <Maximize2 className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>
                    <strong>Layar Penuh Wajib:</strong> Ujian berjalan dalam mode layar penuh. Dilarang menekan tombol Esc atau keluar dari jendela ujian.
                  </span>
                </p>
                <p className="flex items-start gap-2 bg-rose-900/40 p-2.5 rounded-xl border border-rose-800/50">
                  <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <span>
                    <strong>Batas 3x Toleransi:</strong> Berpindah tab atau aplikasi dicatat sistem. Pelanggaran ke-3 memicu{' '}
                    <strong>Auto-Submit</strong> otomatis.
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
