import { APP_CONFIG } from '../config';
import type { ExamResult } from '../types';

const LOCAL_RESULTS_KEY = 'sd3_local_exam_results_v2';
const CUSTOM_GAS_URL_KEY = 'sd3_custom_gas_url';
const LEGACY_GAS_IDS = [
  'AKfycbzBuJrheUE3MRAvNlUEZut3q0LQL5-J62sy8w_rfsBz72VJGt7IHyFPj0WORSB8dUCmeQ',
  'AKfycbx6Bki20asJdxZX-I6kmXwGIyd6pOApUMTD-92t7rFVdIuYH86ApVatKYEsBbZYttJSng',
  'AKfycbygzYgt5yGufQXj0Li0QnAiOLNitswNf0TPQnODZtg7HNgbQOdp1pbEmJruuUvPubDGbw',
];

export const gasSyncService = {
  getGasUrl(): string {
    try {
      const saved = localStorage.getItem(CUSTOM_GAS_URL_KEY);
      if (saved && saved.trim().startsWith('http')) {
        if (LEGACY_GAS_IDS.some((id) => saved.includes(id))) {
          localStorage.removeItem(CUSTOM_GAS_URL_KEY);
          return APP_CONFIG.GOOGLE_APPS_SCRIPT_URL;
        }
        return saved.trim();
      }
    } catch {
      // ignore storage errors
    }
    return APP_CONFIG.GOOGLE_APPS_SCRIPT_URL;
  },

  setGasUrl(url: string): void {
    try {
      if (!url || !url.trim()) {
        localStorage.removeItem(CUSTOM_GAS_URL_KEY);
      } else {
        localStorage.setItem(CUSTOM_GAS_URL_KEY, url.trim());
      }
    } catch (err) {
      console.warn('Gagal menyimpan URL GAS kustom ke localStorage:', err);
    }
  },

  resetGasUrl(): void {
    try {
      localStorage.removeItem(CUSTOM_GAS_URL_KEY);
    } catch {
      // ignore
    }
  },

  getLocalExamResults(): ExamResult[] {
    try {
      const raw = localStorage.getItem(LOCAL_RESULTS_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(
            (r) => !String(r?.id || '').startsWith('res-default-')
          );
          if (cleaned.length !== parsed.length) {
            localStorage.setItem(LOCAL_RESULTS_KEY, JSON.stringify(cleaned));
          }
          return cleaned;
        }
      }
    } catch (err) {
      console.warn('Gagal membaca data hasil tes lokal:', err);
    }
    return [];
  },

  saveLocalExamResult(result: ExamResult): void {
    try {
      const current = this.getLocalExamResults();
      const idx = current.findIndex(
        (item) =>
          item.id === result.id ||
          (item.nama.toLowerCase() === result.nama.toLowerCase() &&
            item.timestamp === result.timestamp)
      );
      if (idx >= 0) {
        current[idx] = result;
      } else {
        current.unshift(result);
      }
      localStorage.setItem(LOCAL_RESULTS_KEY, JSON.stringify(current));
    } catch (err) {
      console.warn('Gagal menyimpan hasil tes ke localStorage:', err);
    }
  },

  deleteLocalExamResult(idOrTimestamp: string, nama?: string): void {
    try {
      const filtered = this.getLocalExamResults().filter(
        (item) =>
          item.id !== idOrTimestamp &&
          item.timestamp !== idOrTimestamp &&
          !(nama && item.nama.toLowerCase() === nama.toLowerCase())
      );
      localStorage.setItem(LOCAL_RESULTS_KEY, JSON.stringify(filtered));
    } catch (err) {
      console.warn('Gagal menghapus data hasil tes lokal:', err);
    }
  },

  clearAllLocalExamResults(): void {
    try {
      localStorage.setItem(LOCAL_RESULTS_KEY, JSON.stringify([]));
    } catch (err) {
      console.warn('Gagal mengosongkan data lokal:', err);
    }
  },

  async testGasConnection(
    customUrl?: string
  ): Promise<{ success: boolean; message: string; rowCount?: number }> {
    const url = (customUrl || this.getGasUrl()).trim();
    if (!url || !url.startsWith('http')) {
      return {
        success: false,
        message: 'URL Google Apps Script tidak valid.',
      };
    }

    try {
      const readUrl = `${url}${url.includes('?') ? '&' : '?'}action=read&t=${Date.now()}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(readUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        if (res.status === 404) {
          return {
            success: false,
            message:
              'Server merespons HTTP 404 (Not Found). Pastikan Web App sudah di-Deploy dengan jenis "Web App" dan akses "Anyone" (Siapa saja).',
          };
        }
        return {
          success: false,
          message: `Server merespons status HTTP ${res.status}`,
        };
      }

      const text = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(text);
      } catch {
        return {
          success: true,
          message: 'Terhubung ke server Google Apps Script (Respons non-JSON).',
          rowCount: 0,
        };
      }

      const rows = Array.isArray(json)
        ? json
        : Array.isArray(json.data)
          ? json.data
          : Array.isArray(json.rows)
            ? json.rows
            : [];

      return {
        success: true,
        message: `Koneksi berhasil! Terhubung ke Google Spreadsheet (${rows.length} baris data ditemukan).`,
        rowCount: rows.length,
      };
    } catch (err) {
      const error = err as Error;
      if (error.name === 'AbortError') {
        return {
          success: false,
          message:
            'Koneksi waktu habis (Timeout 8 detik). Server Google Apps Script lambat merespons.',
        };
      }
      return {
        success: false,
        message:
          error.message ||
          'Gagal terhubung ke Google Apps Script. Periksa koneksi internet atau hak akses Web App.',
      };
    }
  },

  async submitExamResult(result: ExamResult): Promise<{
    success: boolean;
    savedLocally: boolean;
    message: string;
  }> {
    this.saveLocalExamResult(result);

    try {
      window.dispatchEvent(
        new CustomEvent('sd3_exam_submitted', { detail: result })
      );
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sd3_exam_sync_channel');
        ch.postMessage({
          type: 'NEW_SUBMISSION',
          studentName: result.nama,
          result,
        });
        ch.close();
      }
    } catch {
      // ignore broadcast errors
    }

    const url = this.getGasUrl();
    if (!url || !url.startsWith('http')) {
      return {
        success: true,
        savedLocally: true,
        message: 'Hasil tes berhasil disimpan di perangkat ini.',
      };
    }

    const payload = {
      action: 'submit',
      id: result.id || `res-${Date.now()}`,
      timestamp: result.timestamp || new Date().toLocaleString('id-ID'),
      nama: result.nama,
      kelas: result.kelas || APP_CONFIG.KELAS,
      noAbsen: result.noAbsen,
      tglLahir: result.tglLahir || '',
      benar: result.benar,
      salah: result.salah,
      nilai: result.nilai,
      status: result.status,
      mataPelajaran: APP_CONFIG.MATA_PELAJARAN,
      sekolah: APP_CONFIG.SEKOLAH,
      studentName: result.nama,
      className: result.kelas || APP_CONFIG.KELAS,
      absenNumber: result.noAbsen,
      birthDate: result.tglLahir || '',
      correctCount: result.benar,
      incorrectCount: result.salah,
      totalQuestions: (result.benar || 0) + (result.salah || 0),
      finalScore: result.nilai,
      answers: result.detailJawaban || {},
      violationsCount: result.violationsCount || 0,
      pelanggaran: result.violationsCount || 0,
      violationLogs: result.violationLogs || [],
      submissionReason: result.submissionReason || 'normal',
      terminationNote: result.terminationNote || '',
    };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.warn(`GAS POST merespons HTTP ${res.status}`);
        return {
          success: true,
          savedLocally: true,
          message: `Hasil tes tersimpan di perangkat ini. (Cloud respons HTTP ${res.status})`,
        };
      }

      const txt = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(txt);
      } catch {
        parsed = { success: true };
      }

      return {
        success: true,
        savedLocally: true,
        message:
          (typeof parsed.message === 'string' && parsed.message) ||
          'Jawaban dan hasil tes berhasil disimpan ke Google Spreadsheet.',
      };
    } catch (err) {
      console.warn(
        'Gagal sinkronisasi langsung ke Google Apps Script (tersimpan lokal):',
        err
      );
      return {
        success: true,
        savedLocally: true,
        message:
          'Hasil tes tersimpan di perangkat ini. (Sinkronisasi cloud tertunda)',
      };
    }
  },

  async fetchExamResults(): Promise<ExamResult[]> {
    const localResults = this.getLocalExamResults();
    const url = this.getGasUrl();
    if (!url || !url.startsWith('http')) {
      return localResults;
    }

    try {
      const readUrl = `${url}${url.includes('?') ? '&' : '?'}action=read&t=${Date.now()}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(readUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        console.warn(
          `Google Apps Script merespons HTTP ${res.status}, menggunakan data lokal.`
        );
        return localResults;
      }

      const json = await res.json();
      let rows: Record<string, unknown>[] = [];
      if (Array.isArray(json)) {
        rows = json;
      } else if (json && Array.isArray(json.data)) {
        rows = json.data;
      } else if (json && json.status === 'success' && Array.isArray(json.rows)) {
        rows = json.rows;
      }

      const remoteResults: ExamResult[] = rows
        .filter((row) => {
          const name =
            row.Nama || row.nama || row.studentName || row['Nama Siswa'];
          return name && String(name).trim().length > 0;
        })
        .map((row, idx) => {
          const timestamp = String(
            row.Timestamp ||
              row.timestamp ||
              row.waktu ||
              new Date().toLocaleString('id-ID')
          );
          const nama = String(
            row.studentName || row.Nama || row.nama || row['Nama Siswa'] || 'Siswa'
          );
          const kelas = String(
            row.className || row.Kelas || row.kelas || APP_CONFIG.KELAS
          );
          const noAbsen = String(
            row.absenNumber ||
              row['Nomor Absen'] ||
              row.noAbsen ||
              row.NoAbsen ||
              '-'
          );
          const benar = Number(row.correctCount ?? row.Benar ?? row.benar ?? 0);
          const salah = Number(
            row.incorrectCount ?? row.Salah ?? row.salah ?? 0
          );
          const nilai = Number(row.finalScore ?? row.Nilai ?? row.nilai ?? 0);
          const statusRaw = String(
            row.status ||
              row.Status ||
              (nilai >= APP_CONFIG.KKTP ? 'Lulus' : 'Belum Lulus')
          );
          const tglLahir = String(
            row.birthDate || row['Tanggal Lahir'] || row.tglLahir || ''
          );
          const violationsCount = Number(
            row.violationsCount ?? row.pelanggaran ?? row.Pelanggaran ?? 0
          );

          return {
            id: String(row.id || `gas-${idx}-${timestamp}`),
            timestamp,
            nama,
            kelas,
            noAbsen,
            tglLahir,
            benar,
            salah,
            nilai,
            status: statusRaw === 'Lulus' ? 'Lulus' : 'Belum Lulus',
            mataPelajaran: String(
              row['Mata Pelajaran'] ||
                row.mataPelajaran ||
                row.subject ||
                row._sheetSource ||
                APP_CONFIG.MATA_PELAJARAN
            ),
            violationsCount,
            violationLogs: Array.isArray(row.violationLogs)
              ? row.violationLogs
              : [],
            submissionReason:
              row.submissionReason === 'violation_limit' || violationsCount >= 3
                ? 'violation_limit'
                : 'normal',
            terminationNote: String(
              row.terminationNote ||
                row['Catatan Keamanan'] ||
                row.catatan ||
                ''
            ),
          };
        });

      localResults.forEach((loc) => {
        const exists = remoteResults.some(
          (rem) =>
            rem.nama.trim().toLowerCase() === loc.nama.trim().toLowerCase() &&
            rem.noAbsen === loc.noAbsen &&
            (rem.mataPelajaran === loc.mataPelajaran || !loc.mataPelajaran)
        );
        if (!exists) {
          remoteResults.push(loc);
        }
      });

      return remoteResults;
    } catch (err) {
      console.warn(
        'Error saat fetch dari Google Apps Script, menampilkan data lokal:',
        err
      );
      return localResults;
    }
  },

  async deleteExamResult(
    idOrTimestamp: string,
    nama: string,
    mataPelajaran?: string
  ): Promise<{ success: boolean; message: string }> {
    this.deleteLocalExamResult(idOrTimestamp, nama);
    try {
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sd3_exam_sync_channel');
        ch.postMessage({ type: 'DATA_DELETED', nama });
        ch.close();
      }
    } catch {
      // ignore
    }

    const url = this.getGasUrl();
    if (!url || !url.startsWith('http')) {
      return { success: true, message: 'Data berhasil dihapus secara lokal.' };
    }

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'delete',
          timestamp: idOrTimestamp,
          nama,
          studentName: nama,
          mataPelajaran: mataPelajaran || APP_CONFIG.MATA_PELAJARAN,
        }),
      });
      return {
        success: true,
        message: 'Data siswa berhasil dihapus dari lokal dan Google Spreadsheet.',
      };
    } catch {
      return {
        success: true,
        message:
          'Data siswa dihapus secara lokal. (Sinkronisasi hapus cloud tertunda)',
      };
    }
  },

  async clearAllExamResults(
    allSheets = false
  ): Promise<{ success: boolean; message: string }> {
    this.clearAllLocalExamResults();
    try {
      if ('BroadcastChannel' in window) {
        const ch = new BroadcastChannel('sd3_exam_sync_channel');
        ch.postMessage({ type: 'DATA_CLEARED' });
        ch.close();
      }
    } catch {
      // ignore
    }

    const url = this.getGasUrl();
    if (!url || !url.startsWith('http')) {
      return {
        success: true,
        message: 'Seluruh data lokal berhasil dihapus.',
      };
    }

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'clearAll',
          mataPelajaran: APP_CONFIG.MATA_PELAJARAN,
          allSheets,
        }),
      });
      return {
        success: true,
        message: 'Seluruh data nilai siswa berhasil dihapus.',
      };
    } catch {
      return {
        success: true,
        message:
          'Seluruh data nilai siswa dihapus secara lokal. (Sinkronisasi cloud tertunda)',
      };
    }
  },
};
