import { useState } from 'react';
import ExamPage from './components/ExamPage';
import Header from './components/Header';
import IdentityPage from './components/IdentityPage';
import ResultPage from './components/ResultPage';
import TeacherAuthModal from './components/TeacherAuthModal';
import TeacherPanel from './components/TeacherPanel';
import { APP_CONFIG } from './config';
import { DEFAULT_QUESTIONS } from './data/questions';
import type { ExamResult, Question, StudentIdentity } from './types';

const QUESTIONS_STORAGE_KEY = 'sd2_loloan_timur_ipas_questions_v2';
const ALLOW_REVIEW_KEY = 'sd3_loloan_timur_allow_review';
const STRICT_EXAM_MODE_KEY = 'sd3_strict_exam_mode';

export default function App() {
  const [currentStage, setCurrentStage] = useState<1 | 2 | 3 | 4>(1);
  const [previousStage, setPreviousStage] = useState<1 | 2 | 3 | 4>(1);
  const [studentIdentity, setStudentIdentity] =
    useState<StudentIdentity | null>(null);
  const [examResult, setExamResult] = useState<ExamResult | null>(null);

  const [questions, setQuestions] = useState<Question[]>(() => {
    try {
      const saved = localStorage.getItem(QUESTIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          Array.isArray(parsed) &&
          parsed.length === DEFAULT_QUESTIONS.length
        ) {
          return parsed;
        }
      }
    } catch {
      // fallback to default
    }
    return DEFAULT_QUESTIONS;
  });

  const [allowReview, setAllowReview] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ALLOW_REVIEW_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [strictSecurityMode, setStrictSecurityMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STRICT_EXAM_MODE_KEY);
      if (saved !== null) return saved === 'true';
    } catch {
      // ignore
    }
    return true;
  });

  const [isTeacherAuth, setIsTeacherAuth] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const handleUpdateQuestion = (updated: Question) => {
    setQuestions((prev) => {
      const next = prev.map((q) => (q.id === updated.id ? updated : q));
      try {
        localStorage.setItem(QUESTIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleResetQuestions = () => {
    setQuestions(DEFAULT_QUESTIONS);
    try {
      localStorage.removeItem(QUESTIONS_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleToggleAllowReview = (val: boolean) => {
    setAllowReview(val);
    try {
      localStorage.setItem(ALLOW_REVIEW_KEY, String(val));
    } catch {
      // ignore
    }
  };

  const handleToggleStrictMode = (val: boolean) => {
    setStrictSecurityMode(val);
    try {
      localStorage.setItem(STRICT_EXAM_MODE_KEY, String(val));
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-blue-700 selection:text-white">
      <Header
        currentStage={currentStage}
        onOpenTeacherPanel={() => {
          if (isTeacherAuth) {
            setPreviousStage(currentStage);
            setCurrentStage(4);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            setShowAuthModal(true);
          }
        }}
        onBackToStudentView={() => {
          setCurrentStage(previousStage === 4 ? 1 : previousStage);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {currentStage === 1 && (
          <IdentityPage
            onStartExam={(identity) => {
              setStudentIdentity(identity);
              setCurrentStage(2);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            initialIdentity={studentIdentity || undefined}
            strictSecurityMode={strictSecurityMode}
          />
        )}

        {currentStage === 2 && studentIdentity && (
          <ExamPage
            student={studentIdentity}
            questions={questions}
            onFinishExam={(result) => {
              setExamResult(result);
              setCurrentStage(3);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            strictSecurityMode={strictSecurityMode}
          />
        )}

        {currentStage === 3 && examResult && (
          <ResultPage
            result={examResult}
            questions={questions}
            allowReview={allowReview}
            onRestart={() => {
              setExamResult(null);
              setStudentIdentity(null);
              setCurrentStage(1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {currentStage === 4 && (
          <TeacherPanel
            questions={questions}
            onUpdateQuestion={handleUpdateQuestion}
            onResetQuestions={handleResetQuestions}
            allowReview={allowReview}
            onToggleAllowReview={handleToggleAllowReview}
            strictSecurityMode={strictSecurityMode}
            onToggleStrictSecurityMode={handleToggleStrictMode}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            {APP_CONFIG.SEKOLAH} · Kelas {APP_CONFIG.KELAS} ({APP_CONFIG.MATA_PELAJARAN})
          </span>
          <span>Guru Pengampu: {APP_CONFIG.GURU}</span>
        </div>
      </footer>

      <TeacherAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => {
          setIsTeacherAuth(true);
          setShowAuthModal(false);
          setPreviousStage(currentStage);
          setCurrentStage(4);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
