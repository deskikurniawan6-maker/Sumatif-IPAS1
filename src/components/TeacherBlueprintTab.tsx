import { useMemo } from 'react';
import { BookOpen, Download } from 'lucide-react';
import { APP_CONFIG } from '../config';
import type { Question } from '../types';
import { summarizeBlueprint } from '../utils/blueprint';
import { downloadQuestionPaperPdf } from '../utils/pdfExport';

interface TeacherBlueprintTabProps {
  questions: Question[];
}

export default function TeacherBlueprintTab({
  questions,
}: TeacherBlueprintTabProps) {
  const summary = useMemo(() => summarizeBlueprint(questions), [questions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            Kisi-Kisi Penulisan Soal Sumatif {APP_CONFIG.MATA_PELAJARAN}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelas {APP_CONFIG.KELAS} · {APP_CONFIG.SEKOLAH} · Total{' '}
            <span className="tabular-nums font-semibold">
              {summary.total} butir soal
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadQuestionPaperPdf(questions)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Unduh Naskah Soal (PDF)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <p className="font-bold text-slate-900 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-blue-700" />
            <span>Sebaran Elemen / CP</span>
          </p>
          <div className="space-y-1.5">
            {summary.elemenDistribution.map((el) => (
              <div
                key={el.elemen}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-slate-700 truncate">{el.elemen}</span>
                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                  {el.count} ({el.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <p className="font-bold text-slate-900">Distribusi Level Kognitif</p>
          <div className="space-y-1.5">
            {summary.levelDistribution.map((lvl) => (
              <div
                key={lvl.level}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-slate-700">{lvl.label}</span>
                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                  {lvl.count} ({lvl.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <p className="font-bold text-slate-900">Tingkat Kesukaran Soal</p>
          <div className="space-y-1.5">
            {summary.difficultyDistribution.map((d) => (
              <div
                key={d.difficulty}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-slate-700">{d.difficulty}</span>
                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                  {d.count} ({d.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
              <th className="py-3 px-3 text-center w-12">No</th>
              <th className="py-3 px-3">Elemen &amp; Materi Pokok</th>
              <th className="py-3 px-3">Tujuan Pembelajaran</th>
              <th className="py-3 px-3">Indikator Soal</th>
              <th className="py-3 px-3 text-center">Level</th>
              <th className="py-3 px-3 text-center">Kesukaran</th>
              <th className="py-3 px-3 text-center">Kunci</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {summary.blueprints.map((row) => (
              <tr
                key={row.questionId}
                className="hover:bg-slate-50 transition-colors align-top"
              >
                <td className="py-3 px-3 text-center font-mono font-bold text-slate-700 tabular-nums">
                  {row.noSoal}
                </td>
                <td className="py-3 px-3 min-w-[180px]">
                  <p className="font-bold text-slate-900">{row.materiPokok}</p>
                  <p className="text-[11px] text-blue-700 mt-0.5">
                    {row.elemen}
                  </p>
                </td>
                <td className="py-3 px-3 text-slate-700 min-w-[200px] leading-relaxed">
                  {row.tujuanPembelajaran}
                </td>
                <td className="py-3 px-3 text-slate-700 min-w-[220px] leading-relaxed">
                  {row.indikatorSoal}
                </td>
                <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                  {row.levelKognitif}
                </td>
                <td className="py-3 px-3 text-center font-semibold text-slate-700">
                  {row.difficulty}
                </td>
                <td className="py-3 px-3 text-center font-mono font-bold text-blue-700">
                  {row.kunciJawaban}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
