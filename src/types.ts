export type QuestionType = 'pg' | 'pgk' | 'pgk_kategori';
export type DifficultyLevel = 'Mudah' | 'Sedang' | 'Sukar';
export type CognitiveLevel = 'L1' | 'L2' | 'L3';

export interface QuestionOption {
  id: string;
  text: string;
}

export interface StatementItem {
  id: string;
  text: string;
  correctAnswer: boolean;
}

export interface Question {
  id: number;
  type: QuestionType;
  topic: string;
  difficulty: DifficultyLevel;
  elemen?: string;
  levelKognitif?: CognitiveLevel;
  tujuanPembelajaran?: string;
  indikatorSoal?: string;
  bobot?: number;
  imageSvg?: string;
  text: string;
  options?: QuestionOption[];
  shuffledOptions?: QuestionOption[];
  statements?: StatementItem[];
  correctAnswer?: string | string[];
  explanation: string;
}

export interface StudentIdentity {
  nama: string;
  noAbsen: string;
  tglLahir: {
    hari: string;
    bulan: string;
    tahun: string;
  };
}

export interface ViolationLog {
  timestamp: string;
  reason: string;
}

export interface ItemResponse {
  questionId: number;
  isCorrect: boolean;
  score: number;
  maxScore: number;
  status: 'benar' | 'sebagian' | 'salah';
  userAnswerText: string;
}

export interface ExamResult {
  id: string;
  timestamp: string;
  nama: string;
  kelas: string;
  noAbsen: string;
  tglLahir: string;
  benar: number;
  salah: number;
  nilai: number;
  status: 'Lulus' | 'Belum Lulus';
  mataPelajaran?: string;
  durasiPengerjaan?: string;
  detailJawaban?: Record<number, unknown>;
  itemResponses?: Record<number, ItemResponse>;
  violationsCount?: number;
  violationLogs?: ViolationLog[];
  submissionReason?: 'normal' | 'violation_limit';
  terminationNote?: string;
}

export interface BlueprintRow {
  questionId: number;
  noSoal: number;
  elemen: string;
  tujuanPembelajaran: string;
  materiPokok: string;
  indikatorSoal: string;
  levelKognitif: CognitiveLevel;
  levelKognitifLabel: string;
  bentukSoal: string;
  kunciJawaban: string;
  bobotSkor: number;
  difficulty: DifficultyLevel;
}

export interface ItemStat {
  questionId: number;
  questionNumber: number;
  topic: string;
  elemen: string;
  type: QuestionType;
  levelKognitif: CognitiveLevel;
  difficulty: DifficultyLevel;
  correctCount: number;
  partialCount: number;
  wrongCount: number;
  totalStudents: number;
  persentaseKetercapaian: number;
  klasifikasiKesukaran: DifficultyLevel;
  dayaPembeda: number;
  dayaPembedaLabel: string;
  kunciJawaban: string;
  bobot: number;
}

export interface StudentDiagnostic {
  result: ExamResult;
  totalScore: number;
  maxPossibleScore: number;
  nilaiAkhir: number;
  isLulus: boolean;
  correctQuestions: number[];
  partialQuestions: number[];
  wrongQuestions: number[];
  weakTopics: Array<{
    topic: string;
    elemen: string;
    wrongQuestions: number[];
  }>;
  weakIndicators: string[];
  recommendations: string[];
}
