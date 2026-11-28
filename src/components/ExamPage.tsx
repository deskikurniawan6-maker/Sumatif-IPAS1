import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  Maximize2,
  Send,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import { gasSyncService } from '../services/gasSync';
import type {
  ExamResult,
  ItemResponse,
  Question,
  StudentIdentity,
  ViolationLog,
} from '../types';
import { getCorrectKeyLabel } from '../utils/blueprint';
import {
  enterFullscreen,
  exitFullscreen,
  isFullscreenActive,
} from '../utils/fullscreen';
import { downloadQuestionPaperPdf } from '../utils/pdfExport';

interface ExamPageProps {
  student: StudentIdentity;
  questions: Question[];
  onFinishExam: (result: ExamResult) => void;
  strictSecurityMode?: boolean;
}

type AnswerValue = string | string[] | Record<string, boolean>;

export default function ExamPage({
  student,
  questions,
  onFinishExam,
  strictSecurityMode = true,
}: ExamPageProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [violationsCount, setViolationsCount] = useState(0);
  const [violationLogs, setViolationLogs] = useState<ViolationLog[]>([]);
  const [needsFullscreen, setNeedsFullscreen] = useState(false);
  const [warningModal, setWarningModal] = useState<{
    level: number;
    reason: string;
  } | null>(null);
  const [autoSubmitting, setAutoSubmitting] = useState<
    'violation_limit' | 'timeout' | null
  >(null);

  const totalDurationSeconds = APP_CONFIG.ALOKASI_WAKTU_MENIT * 60;
  const startTimeRef = useRef(Date.now());
  const [remainingSeconds, setRemainingSeconds] = useState(totalDurationSeconds);
  const isMountedRef = useRef(true);
  const hasSubmittedRef = useRef(false);
  const hasEnteredFullscreenRef = useRef(false);
  const lastViolationAtRef = useRef(0);
  const violationsCountRef = useRef(0);
  const violationLogsRef = useRef<ViolationLog[]>([]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const totalQuestions = questions.length;

  const isQuestionAnswered = useCallback(
    (idx: number) => {
      const q = questions[idx];
      const ans = answers[idx];
      if (!q || ans === undefined || ans === null) return false;
      if (q.type === 'pg') {
        return typeof ans === 'string' && ans.length > 0;
      }
      if (q.type === 'pgk') {
        return Array.isArray(ans) && ans.length > 0;
      }
      if (q.type === 'pgk_kategori') {
        const stmtLen = q.statements?.length || 0;
        return (
          typeof ans === 'object' &&
          !Array.isArray(ans) &&
          Object.keys(ans).length === stmtLen
        );
      }
      return false;
    },
    [answers, questions]
  );

  const answeredCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < totalQuestions; i++) {
      if (isQuestionAnswered(i)) count++;
    }
    return count;
  }, [totalQuestions, isQuestionAnswered]);

  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const allAnswered = answeredCount === totalQuestions;
  const currentQuestion = questions[currentIndex];

  const buildResult = useCallback(
    (
      reason: 'normal' | 'violation_limit' = 'normal',
      vCount = violationsCountRef.current,
      vLogs = violationLogsRef.current
    ): ExamResult => {
      let totalCorrectScore = 0;
      const detailJawaban: Record<number, unknown> = {};
      const itemResponses: Record<number, ItemResponse> = {};

      questions.forEach((q, idx) => {
        const ans = answers[idx];
        detailJawaban[q.id] = ans;

        if (q.type === 'pg') {
          const keyOpt = q.options?.find((o) => o.id === q.correctAnswer);
          const ok =
            typeof ans === 'string' &&
            (ans === q.correctAnswer ||
              (keyOpt !== undefined && ans === keyOpt.text));
          if (ok) totalCorrectScore += 1;
          itemResponses[q.id] = {
            questionId: q.id,
            isCorrect: ok,
            score: ok ? 1 : 0,
            maxScore: 1,
            status: ok ? 'benar' : 'salah',
            userAnswerText: typeof ans === 'string' ? ans : '-',
          };
        } else if (q.type === 'pgk') {
          const keyIds = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
          const keyTexts = (q.options || [])
            .filter((o) => keyIds.includes(o.id))
            .map((o) => o.text);
          const ansArr = Array.isArray(ans) ? ans : [];
          const exact =
            (keyIds.length === ansArr.length &&
              keyIds.every((id) => ansArr.includes(id))) ||
            (keyTexts.length === ansArr.length &&
              keyTexts.every((t) => ansArr.includes(t)));
          const partial = ansArr.filter(
            (a) => keyIds.includes(a) || keyTexts.includes(a)
          ).length;

          if (exact) {
            totalCorrectScore += 1;
            itemResponses[q.id] = {
              questionId: q.id,
              isCorrect: true,
              score: 1,
              maxScore: 1,
              status: 'benar',
              userAnswerText: ansArr.join(', '),
            };
          } else if (partial > 0) {
            totalCorrectScore += 0.5;
            itemResponses[q.id] = {
              questionId: q.id,
              isCorrect: false,
              score: 0.5,
              maxScore: 1,
              status: 'sebagian',
              userAnswerText: ansArr.join(', '),
            };
          } else {
            itemResponses[q.id] = {
              questionId: q.id,
              isCorrect: false,
              score: 0,
              maxScore: 1,
              status: 'salah',
              userAnswerText: ansArr.length > 0 ? ansArr.join(', ') : 'Kosong',
            };
          }
        } else if (q.type === 'pgk_kategori') {
          const stmts = q.statements || [];
          const ansObj =
            typeof ans === 'object' && ans !== null && !Array.isArray(ans)
              ? ans
              : {};
          let match = 0;
          stmts.forEach((st) => {
            if (ansObj[st.id] === st.correctAnswer) match += 1;
          });
          if (match === stmts.length && stmts.length > 0) {
            totalCorrectScore += 1;
            itemResponses[q.id] = {
              questionId: q.id,
              isCorrect: true,
              score: 1,
              maxScore: 1,
              status: 'benar',
              userAnswerText: 'Semua Benar',
            };
          } else if (match > 0) {
            const sc = Math.round((match / stmts.length) * 100) / 100;
            totalCorrectScore += sc;
            itemResponses[q.id] = {
              questionId: q.id,
              isCorrect: false,
              score: sc,
              maxScore: 1,
              status: 'sebagian',
              userAnswerText: `${match}/${stmts.length} Benar`,
            };
          } else {
            itemResponses[q.id] = {
              questionId: q.id,
              isCorrect: false,
              score: 0,
              maxScore: 1,
              status: 'salah',
              userAnswerText: 'Salah Semua',
            };
          }
        } else {
          itemResponses[q.id] = {
            questionId: q.id,
            isCorrect: false,
            score: 0,
            maxScore: 1,
            status: 'salah',
            userAnswerText: getCorrectKeyLabel(q),
          };
        }
      });

      const benar = Math.round(totalCorrectScore * 10) / 10;
      const salah = Math.max(
        0,
        Math.round((totalQuestions - totalCorrectScore) * 10) / 10
      );
      const nilai =
        totalQuestions > 0
          ? Math.round((totalCorrectScore / totalQuestions) * 100)
          : 0;
      const status = nilai >= APP_CONFIG.KKTP ? 'Lulus' : 'Belum Lulus';
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 1000)
      );
      const durasiPengerjaan = `${Math.floor(elapsedSec / 60)} menit ${elapsedSec % 60} detik`;
      const tglLahir = `${student.tglLahir.hari} ${student.tglLahir.bulan} ${student.tglLahir.tahun}`;
      const timestamp = new Date().toLocaleString('id-ID');

      return {
        id: `res-${Date.now()}`,
        timestamp,
        nama: student.nama,
        kelas: APP_CONFIG.KELAS,
        noAbsen: student.noAbsen,
        tglLahir,
        benar,
        salah,
        nilai,
        status,
        mataPelajaran: APP_CONFIG.MATA_PELAJARAN,
        durasiPengerjaan,
        detailJawaban,
        itemResponses,
        violationsCount: vCount,
        violationLogs: vLogs,
        submissionReason: reason,
        terminationNote:
          reason === 'violation_limit'
            ? `Ujian dihentikan otomatis oleh sistem setelah tercatat ${vCount}x pelanggaran keluar tab atau layar penuh.`
            : '',
      };
    },
    [answers, questions, student, totalQuestions]
  );

  const registerViolation = useCallback(
    async (reason: string) => {
      if (!isMountedRef.current || hasSubmittedRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1200) return;
      lastViolationAtRef.current = now;

      const nextCount = violationsCountRef.current + 1;
      violationsCountRef.current = nextCount;
      setViolationsCount(nextCount);

      const logEntry: ViolationLog = {
        timestamp: new Date().toLocaleTimeString('id-ID'),
        reason,
      };
      const nextLogs = [...violationLogsRef.current, logEntry];
      violationLogsRef.current = nextLogs;
      setViolationLogs(nextLogs);

      if (nextCount >= 3) {
        hasSubmittedRef.current = true;
        setWarningModal(null);
        setNeedsFullscreen(false);
        setAutoSubmitting('violation_limit');
        const result = buildResult('violation_limit', nextCount, nextLogs);
        try {
          await gasSyncService.submitExamResult(result);
        } catch {
          // stored locally
        }
        await exitFullscreen();
        onFinishExam(result);
      } else {
        setWarningModal({ level: nextCount, reason });
      }
    },
    [buildResult, onFinishExam]
  );

  useEffect(() => {
    const interval = setInterval(() => {
      if (hasSubmittedRef.current || !isMountedRef.current) return;
      const elapsedSec = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const nextRemaining = Math.max(0, totalDurationSeconds - elapsedSec);
      setRemainingSeconds(nextRemaining);

      if (nextRemaining <= 0 && !hasSubmittedRef.current) {
        hasSubmittedRef.current = true;
        setWarningModal(null);
        setNeedsFullscreen(false);
        setShowConfirmModal(false);
        setAutoSubmitting('timeout');
        const result = buildResult('normal');
        result.terminationNote = `Waktu pengerjaan ujian (${APP_CONFIG.ALOKASI_WAKTU}) telah habis. Jawaban dikirim otomatis oleh sistem.`;
        void (async () => {
          try {
            await gasSyncService.submitExamResult(result);
          } catch {
            // stored locally
          }
          await exitFullscreen();
          onFinishExam(result);
        })();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [totalDurationSeconds, buildResult, onFinishExam]);

  useEffect(() => {
    if (!strictSecurityMode) return;
    if (isFullscreenActive()) {
      hasEnteredFullscreenRef.current = true;
      setNeedsFullscreen(false);
    } else {
      setNeedsFullscreen(true);
    }

    const handleVisibility = () => {
      if (document.hidden && !hasSubmittedRef.current) {
        registerViolation('Berpindah tab atau meminimalkan jendela browser');
      }
    };
    const handleBlur = () => {
      if (!hasSubmittedRef.current) {
        registerViolation('Jendela ujian kehilangan fokus / berpindah aplikasi');
      }
    };
    const handleFullscreenChange = () => {
      if (
        !isFullscreenActive() &&
        hasEnteredFullscreenRef.current &&
        !hasSubmittedRef.current
      ) {
        setNeedsFullscreen(true);
        registerViolation('Keluar dari mode layar penuh');
      } else if (isFullscreenActive()) {
        hasEnteredFullscreenRef.current = true;
        setNeedsFullscreen(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [strictSecurityMode, registerViolation]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasSubmittedRef.current) {
        e.preventDefault();
        e.returnValue =
          'Ujian sedang berlangsung. Jika Anda keluar atau memuat ulang, data Anda dapat terganggu.';
        return e.returnValue;
      }
      return undefined;
    };
    const handleContextMenu = (e: MouseEvent) => {
      if (isMountedRef.current && strictSecurityMode) {
        e.preventDefault();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isMountedRef.current || !strictSecurityMode) return;
      const lower = e.key.toLowerCase();
      if (
        (e.key === 'Escape' || e.key === 'Esc' || e.code === 'Escape') &&
        hasEnteredFullscreenRef.current
      ) {
        registerViolation('Keluar dari mode layar penuh (Menekan tombol Esc)');
        setNeedsFullscreen(true);
      }
      if (
        ((e.ctrlKey || e.metaKey) &&
          ['c', 'v', 'x', 'u', 'p', 's', 'r'].includes(lower)) ||
        e.key === 'F12' ||
        e.key === 'F5' ||
        e.key === 'F11' ||
        ((e.ctrlKey || e.metaKey) &&
          e.shiftKey &&
          ['i', 'j', 'c'].includes(lower))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [strictSecurityMode, registerViolation]);

  const handleSelectPg = (optionId: string) => {
    setInlineError(null);
    setAnswers((prev) => ({ ...prev, [currentIndex]: optionId }));
  };

  const handleTogglePgk = (optionId: string) => {
    setInlineError(null);
    setAnswers((prev) => {
      const curr = Array.isArray(prev[currentIndex])
        ? (prev[currentIndex] as string[])
        : [];
      const next = curr.includes(optionId)
        ? curr.filter((x) => x !== optionId)
        : [...curr, optionId];
      return { ...prev, [currentIndex]: next };
    });
  };

  const handleSelectCategory = (stmtId: string, val: boolean) => {
    setInlineError(null);
    setAnswers((prev) => {
      const curr =
        typeof prev[currentIndex] === 'object' &&
        prev[currentIndex] !== null &&
        !Array.isArray(prev[currentIndex])
          ? (prev[currentIndex] as Record<string, boolean>)
          : {};
      return { ...prev, [currentIndex]: { ...curr, [stmtId]: val } };
    });
  };

  const handleSubmitExam = async () => {
    if (!allAnswered) {
      setInlineError(
        `Masih ada ${totalQuestions - answeredCount} butir soal yang belum dijawab. Harap jawab seluruh soal terlebih dahulu.`
      );
      setShowConfirmModal(false);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    hasSubmittedRef.current = true;
    const result = buildResult('normal');

    try {
      await gasSyncService.submitExamResult(result);
      await exitFullscreen();
      setIsSubmitting(false);
      setShowConfirmModal(false);
      onFinishExam(result);
    } catch (err) {
      hasSubmittedRef.current = false;
      setIsSubmitting(false);
      setSubmitError(
        (err as Error).message ||
          'Gagal mengirim data ke server. Periksa koneksi internet atau konfigurasi Google Apps Script.'
      );
    }
  };

  const options =
    currentQuestion?.shuffledOptions || currentQuestion?.options || [];

  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const formattedCountdown = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const isCriticalTime = remainingSeconds <= 300;
  const isLowTime = remainingSeconds > 300 && remainingSeconds <= 600;

  return (
    <div
      className="max-w-6xl mx-auto py-6 px-4 sm:px-6 select-none"
      onContextMenu={(e) => {
        if (strictSecurityMode) e.preventDefault();
      }}
    >
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="text-sm font-bold text-slate-900">
                  {student.nama}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-slate-700 tabular-nums">
                  Absen {student.noAbsen}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-blue-700">
                  Kelas {APP_CONFIG.KELAS}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                {strictSecurityMode ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Pengawasan Aktif</span>
                  </span>
                ) : (
                  <span className="text-slate-500 font-medium">
                    Mode Fleksibel
                  </span>
                )}
                {strictSecurityMode && violationsCount > 0 && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-700 font-extrabold tabular-nums">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Pelanggaran: {violationsCount}/3</span>
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {APP_CONFIG.SEKOLAH} · {APP_CONFIG.MATA_PELAJARAN} ({APP_CONFIG.MATERI})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              id="exam-timer-display"
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                isCriticalTime
                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                  : isLowTime
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
              title={`Alokasi waktu total: ${APP_CONFIG.ALOKASI_WAKTU}`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {isCriticalTime
                  ? 'Waktu Hampir Habis'
                  : isLowTime
                    ? 'Sisa Waktu Menipis'
                    : 'Sisa Waktu'}
              </span>
              <span className="font-mono font-extrabold text-sm tabular-nums">
                {formattedCountdown}
              </span>
            </div>

            <button
              id="btn-download-questions-pdf"
              type="button"
              onClick={() => downloadQuestionPaperPdf(questions)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors border border-slate-300 cursor-pointer whitespace-nowrap"
              title="Unduh Lembar Naskah Soal dalam bentuk PDF"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Unduh Soal (PDF)</span>
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100">
          <div className="flex justify-between items-center text-xs font-semibold mb-1.5">
            <span className="text-slate-600 tabular-nums">
              Terjawab: <strong className="text-slate-900">{answeredCount}</strong> dari{' '}
              {totalQuestions} soal
            </span>
            <span className="text-blue-700 font-bold tabular-nums">
              {progressPercent}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {inlineError && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{inlineError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl p-6 sm:p-8 border border-slate-200">
          {currentQuestion && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-extrabold text-sm text-slate-900 tabular-nums">
                    Soal Nomor {currentIndex + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-blue-700">
                    {currentQuestion.topic}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Tingkat {currentQuestion.difficulty}</span>
                </div>
                <span className="text-xs font-semibold text-slate-400 tabular-nums">
                  {currentIndex + 1} / {totalQuestions}
                </span>
              </div>

              {currentQuestion.imageSvg && (
                <div
                  className="mb-6 p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-center overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: currentQuestion.imageSvg }}
                />
              )}

              <p className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed mb-6">
                {currentQuestion.text}
              </p>

              {currentQuestion.type === 'pg' && (
                <div className="space-y-3">
                  {options.map((opt) => {
                    const selected = answers[currentIndex] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectPg(opt.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                          selected
                            ? 'bg-blue-50 border-blue-600 text-slate-900'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            selected
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {opt.id}
                        </span>
                        <span className="text-sm sm:text-base leading-relaxed pt-0.5">
                          {opt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === 'pgk' && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-blue-700 mb-2">
                    Pilih lebih dari satu jawaban yang benar:
                  </p>
                  {options.map((opt) => {
                    const currArr = Array.isArray(answers[currentIndex])
                      ? (answers[currentIndex] as string[])
                      : [];
                    const selected = currArr.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleTogglePgk(opt.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                          selected
                            ? 'bg-blue-50 border-blue-600 text-slate-900'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                            selected
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {selected && <Check className="w-4 h-4" />}
                        </span>
                        <span className="text-sm sm:text-base leading-relaxed">
                          <strong className="mr-1.5">{opt.id}.</strong>
                          {opt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === 'pgk_kategori' &&
                currentQuestion.statements && (
                  <div className="space-y-3">
                    {currentQuestion.statements.map((stmt, sIdx) => {
                      const currMap =
                        typeof answers[currentIndex] === 'object' &&
                        answers[currentIndex] !== null &&
                        !Array.isArray(answers[currentIndex])
                          ? (answers[currentIndex] as Record<string, boolean>)
                          : {};
                      const val = currMap[stmt.id];
                      return (
                        <div
                          key={stmt.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <p className="text-sm text-slate-800">
                            <span className="font-bold mr-1.5">{sIdx + 1}.</span>
                            {stmt.text}
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSelectCategory(stmt.id, true)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                val === true
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              Benar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectCategory(stmt.id, false)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                val === false
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              Salah
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

              <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  id="btn-prev-question"
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>

                {currentIndex < totalQuestions - 1 ? (
                  <button
                    id="btn-next-question"
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    <span>Selanjutnya</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    id="btn-finish-exam-inline"
                    type="button"
                    onClick={() => setShowConfirmModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Selesai &amp; Kirim</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <aside className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 space-y-5 lg:sticky lg:top-20">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Navigasi Nomor Soal
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik nomor untuk melompat ke butir soal tertentu
            </p>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const answered = isQuestionAnswered(idx);
              const active = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-9 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer border ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : answered
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block" />
              Sudah dijawab
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-100 border border-slate-200 inline-block" />
              Belum dijawab
            </span>
          </div>

          <button
            id="btn-open-submit-modal"
            type="button"
            onClick={() => setShowConfirmModal(true)}
            className={`w-full py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              allAnswered
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Kirim Jawaban ({answeredCount}/{totalQuestions})</span>
          </button>
        </aside>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Konfirmasi Pengiriman Jawaban
                </h3>
                <p className="text-xs text-slate-500">
                  Periksa kembali kepastian jawaban Anda
                </p>
              </div>
            </div>

            {allAnswered ? (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs mb-5 space-y-1">
                <p className="font-bold">
                  Apakah Anda yakin ingin mengirim jawaban?
                </p>
                <p>
                  Setelah dikirim, nilai akan dihitung dan tersimpan secara permanen ke rekap Google Spreadsheet sekolah.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs mb-5">
                <p className="font-bold mb-1">
                  Peringatan: Belum Semua Soal Dijawab!
                </p>
                <p>
                  Anda baru menjawab{' '}
                  <span className="font-bold tabular-nums">{answeredCount}</span>{' '}
                  dari{' '}
                  <span className="tabular-nums">{totalQuestions}</span> butir soal. Sesuai ketentuan, Anda tidak dapat mengirim tes sebelum seluruh soal terjawab.
                </p>
              </div>
            )}

            {submitError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs mb-4">
                <p className="font-bold mb-1 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Gagal Mengirim Data</span>
                </p>
                <p>{submitError}</p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                id="btn-cancel-submit"
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setShowConfirmModal(false);
                  setSubmitError(null);
                }}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal / Kembali ke Soal
              </button>
              {allAnswered && (
                <button
                  id="btn-confirm-submit-answers"
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmitExam}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengirim ke Server...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Ya, Kirim Jawaban</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {strictSecurityMode &&
        needsFullscreen &&
        !warningModal &&
        !hasSubmittedRef.current &&
        !autoSubmitting && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border-2 border-rose-500 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-9 h-9" />
              </div>
              <div>
                <p className="text-xs font-bold text-rose-700 mb-1">
                  Peringatan Integritas Ujian
                </p>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                  Ujian Harus Dikerjakan dalam Mode Layar Penuh!
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Untuk menjaga integritas dan ketertiban evaluasi, tes hanya dapat dikerjakan dalam tampilan layar penuh tanpa gangguan aplikasi lain.
                </p>
              </div>
              <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 text-left flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Menekan tombol <strong>Esc</strong> atau berpindah layar terekam oleh sistem pengawasan guru.
                </span>
              </div>
              <button
                id="btn-resume-fullscreen"
                type="button"
                onClick={async () => {
                  if ((await enterFullscreen()) || isFullscreenActive()) {
                    hasEnteredFullscreenRef.current = true;
                    setNeedsFullscreen(false);
                  }
                }}
                className="w-full py-3.5 px-6 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-5 h-5" />
                <span>Aktifkan Layar Penuh &amp; Lanjutkan</span>
              </button>
            </div>
          </div>
        )}

      {warningModal && !autoSubmitting && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
          <div
            className={`bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border-2 text-center space-y-4 ${
              warningModal.level === 2 ? 'border-rose-600' : 'border-amber-500'
            }`}
          >
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto ${
                warningModal.level === 2
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-amber-100 text-amber-600'
              }`}
            >
              <AlertTriangle className="w-9 h-9" />
            </div>
            <div>
              <p
                className={`text-xs font-black tracking-wide mb-1 ${
                  warningModal.level === 2 ? 'text-rose-700' : 'text-amber-700'
                }`}
              >
                {warningModal.level === 1
                  ? 'Peringatan 1 dari 3'
                  : 'Peringatan Darurat 2 dari 3'}
              </p>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                {warningModal.level === 1
                  ? 'Anda Terdeteksi Melakukan Pelanggaran!'
                  : 'Segera Kembali ke Soal Ujian!'}
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {warningModal.level === 1
                  ? `Aktivitas keluar layar penuh atau meninggalkan halaman ujian (${warningModal.reason}) terekam sistem (1 dari batas 3 kali). Harap tetap fokus pada lembar soal.`
                  : 'PERINGATAN DARURAT: Ini adalah pelanggaran ke-2 dari batas maksimal 3 kali. Jika Anda keluar sekali lagi, ujian akan DIHENTIKAN & DIKIRIM OTOMATIS oleh sistem.'}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setWarningModal(null);
                if (strictSecurityMode && !isFullscreenActive()) {
                  if (!(await enterFullscreen())) {
                    setNeedsFullscreen(true);
                  }
                }
              }}
              className={`w-full py-3 px-5 rounded-xl font-bold text-sm text-white cursor-pointer transition-colors ${
                warningModal.level === 2
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              Saya Mengerti, Kembali ke Ujian
            </button>
          </div>
        </div>
      )}

      {autoSubmitting && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/95">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 text-center space-y-4">
            <Loader2 className="w-10 h-10 text-rose-600 animate-spin mx-auto" />
            <h3 className="text-lg font-black text-slate-900">
              {autoSubmitting === 'timeout'
                ? 'Waktu Ujian Habis — Auto-Submit'
                : 'Batas Pelanggaran Tercapai — Auto-Submit'}
            </h3>
            <p className="text-xs text-slate-600">
              Sistem sedang mengunci jawaban dan menyimpan hasil ujian ke Google Spreadsheet...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
