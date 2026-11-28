import { useMemo, useState } from 'react';
import { Edit3, RotateCcw, Search } from 'lucide-react';
import type { Question } from '../types';
import { getCorrectKeyLabel } from '../utils/blueprint';

interface TeacherQuestionBankTabProps {
  questions: Question[];
  onEditQuestion: (q: Question) => void;
  onRequestResetQuestions: () => void;
}

export default function TeacherQuestionBankTab({
  questions,
  onEditQuestion,
  onRequestResetQuestions,
}: TeacherQuestionBankTabProps) {
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('Semua');

  const topics = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => set.add(q.topic));
    return ['Semua', ...Array.from(set)];
  }, [questions]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions
      .map((item, idx) => ({ item, nomor: idx + 1 }))
      .filter(({ item }) => {
        const matchTopic =
          topicFilter === 'Semua' || item.topic === topicFilter;
        const matchText =
          !qLower ||
          item.text.toLowerCase().includes(qLower) ||
          item.topic.toLowerCase().includes(qLower) ||
          item.explanation.toLowerCase().includes(qLower);
        return matchTopic && matchText;
      });
  }, [questions, search, topicFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari teks soal, topik, atau pembahasan..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
            />
          </div>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
          >
            {topics.map((t) => (
              <option key={t} value={t}>
                {t === 'Semua' ? 'Semua Topik' : t}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onRequestResetQuestions}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Kembalikan Bank Soal Asli</span>
        </button>
      </div>

      <div className="space-y-4">
        {filtered.map(({ item, nomor }) => (
          <div
            key={item.id}
            className="p-5 rounded-2xl border border-slate-200 bg-white space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-extrabold text-slate-900 tabular-nums">
                  Soal #{nomor}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-blue-700">
                  {item.topic}
                </span>
                <span aria-hidden="true">·</span>
                <span>{item.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-emerald-700">
                  Kunci: {getCorrectKeyLabel(item)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onEditQuestion(item)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Soal</span>
              </button>
            </div>

            {item.imageSvg && (
              <div
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-center overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: item.imageSvg }}
              />
            )}

            <p className="text-sm font-semibold text-slate-900 leading-relaxed">
              {item.text}
            </p>

            {item.options && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {item.options.map((opt) => {
                  const isKey = item.correctAnswer === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`p-2.5 rounded-lg border ${
                        isKey
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="font-bold mr-1.5">{opt.id}.</span>
                      {opt.text}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-slate-700">
              <span className="font-bold text-blue-900">Pembahasan: </span>
              {item.explanation}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
