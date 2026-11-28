import type {
  BlueprintRow,
  CognitiveLevel,
  DifficultyLevel,
  Question,
  QuestionType,
} from '../types';

export function getCorrectKeyLabel(question: Question): string {
  if (question.type === 'pg' || question.type === 'pgk') {
    return Array.isArray(question.correctAnswer)
      ? question.correctAnswer.join(', ')
      : String(question.correctAnswer || 'A');
  }
  if (question.type === 'pgk_kategori') {
    if (question.statements && question.statements.length > 0) {
      return question.statements
        .map((st, idx) => `${idx + 1}:${st.correctAnswer ? 'B' : 'S'}`)
        .join(', ');
    }
    return 'B/S';
  }
  return '-';
}

export function getQuestionTypeLabel(type: QuestionType): string {
  if (type === 'pgk') return 'Pilihan Ganda Kompleks';
  if (type === 'pgk_kategori') return 'PGK Kategori (Benar/Salah)';
  return 'Pilihan Ganda (PG)';
}

export function getCognitiveLevelLabel(level: CognitiveLevel): string {
  if (level === 'L1') return 'L1 (Pemahaman / C1-C2)';
  if (level === 'L2') return 'L2 (Aplikasi / C3)';
  return 'L3 (Penalaran / C4-C6)';
}

function inferElemen(topic: string): string {
  const lower = topic.toLowerCase();
  if (lower.includes('pencernaan') || lower.includes('gizi')) {
    return 'Pemahaman IPAS (Sistem Pencernaan)';
  }
  if (lower.includes('pernapasan') || lower.includes('paru')) {
    return 'Pemahaman IPAS (Sistem Pernapasan)';
  }
  if (
    lower.includes('pahlawan') ||
    lower.includes('penjajahan') ||
    lower.includes('warisan')
  ) {
    return 'Pemahaman IPAS (Sejarah Perjuangan)';
  }
  return 'Pemahaman IPAS';
}

function inferCognitiveLevel(difficulty: DifficultyLevel): CognitiveLevel {
  if (difficulty === 'Mudah') return 'L1';
  if (difficulty === 'Sukar') return 'L3';
  return 'L2';
}

export function getBlueprintForQuestion(
  question: Question,
  index: number
): BlueprintRow {
  const elemen = question.elemen || inferElemen(question.topic);
  const levelKognitif =
    question.levelKognitif || inferCognitiveLevel(question.difficulty);
  const tujuanPembelajaran =
    question.tujuanPembelajaran ||
    `Peserta didik mampu memahami dan menerapkan konsep materi ${question.topic} dalam pembelajaran IPAS.`;
  const indikatorSoal =
    question.indikatorSoal ||
    `Disajikan stimulus masalah tentang ${question.topic}, peserta didik dapat menentukan jawaban yang tepat.`;
  const bobotSkor = question.bobot ?? 1;

  return {
    questionId: question.id,
    noSoal: index + 1,
    elemen,
    tujuanPembelajaran,
    materiPokok: question.topic,
    indikatorSoal,
    levelKognitif,
    levelKognitifLabel: getCognitiveLevelLabel(levelKognitif),
    bentukSoal: getQuestionTypeLabel(question.type),
    kunciJawaban: getCorrectKeyLabel(question),
    bobotSkor,
    difficulty: question.difficulty,
  };
}

export function summarizeBlueprint(questions: Question[]) {
  const total = questions.length;
  const blueprints = questions.map((q, idx) => getBlueprintForQuestion(q, idx));
  const elemenCounts: Record<string, number> = {};
  const levelCounts: Record<CognitiveLevel, number> = { L1: 0, L2: 0, L3: 0 };
  const diffCounts: Record<DifficultyLevel, number> = {
    Mudah: 0,
    Sedang: 0,
    Sukar: 0,
  };
  const typeCounts: Record<QuestionType, number> = {
    pg: 0,
    pgk: 0,
    pgk_kategori: 0,
  };

  blueprints.forEach((bp, idx) => {
    elemenCounts[bp.elemen] = (elemenCounts[bp.elemen] || 0) + 1;
    levelCounts[bp.levelKognitif] = (levelCounts[bp.levelKognitif] || 0) + 1;
    const q = questions[idx];
    if (q) {
      diffCounts[q.difficulty] = (diffCounts[q.difficulty] || 0) + 1;
      typeCounts[q.type] = (typeCounts[q.type] || 0) + 1;
    }
  });

  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  return {
    total,
    blueprints,
    elemenDistribution: Object.entries(elemenCounts).map(([elemen, count]) => ({
      elemen,
      count,
      percentage: pct(count),
    })),
    levelDistribution: [
      {
        level: 'L1' as CognitiveLevel,
        label: 'L1 (Pemahaman / C1-C2)',
        desc: 'Mengingat & Memahami konsep dasar',
        count: levelCounts.L1,
        percentage: pct(levelCounts.L1),
        color: 'blue',
      },
      {
        level: 'L2' as CognitiveLevel,
        label: 'L2 (Aplikasi / C3)',
        desc: 'Menerapkan konsep pada konteks nyata',
        count: levelCounts.L2,
        percentage: pct(levelCounts.L2),
        color: 'emerald',
      },
      {
        level: 'L3' as CognitiveLevel,
        label: 'L3 (Penalaran / C4-C6 HOTS)',
        desc: 'Menerapkan penalaran & pemecahan masalah kompleks',
        count: levelCounts.L3,
        percentage: pct(levelCounts.L3),
        color: 'amber',
      },
    ],
    difficultyDistribution: [
      {
        difficulty: 'Mudah' as DifficultyLevel,
        count: diffCounts.Mudah,
        percentage: pct(diffCounts.Mudah),
        color: 'emerald',
      },
      {
        difficulty: 'Sedang' as DifficultyLevel,
        count: diffCounts.Sedang,
        percentage: pct(diffCounts.Sedang),
        color: 'blue',
      },
      {
        difficulty: 'Sukar' as DifficultyLevel,
        count: diffCounts.Sukar,
        percentage: pct(diffCounts.Sukar),
        color: 'rose',
      },
    ],
    typeDistribution: [
      {
        type: 'pg' as QuestionType,
        label: 'Pilihan Ganda (PG)',
        count: typeCounts.pg,
        percentage: pct(typeCounts.pg),
      },
      {
        type: 'pgk' as QuestionType,
        label: 'Pilihan Ganda Kompleks (PGK)',
        count: typeCounts.pgk,
        percentage: pct(typeCounts.pgk),
      },
      {
        type: 'pgk_kategori' as QuestionType,
        label: 'Benar / Salah (PGK Kategori)',
        count: typeCounts.pgk_kategori,
        percentage: pct(typeCounts.pgk_kategori),
      },
    ],
  };
}
