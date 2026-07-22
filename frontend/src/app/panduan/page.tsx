// PANDUAN — halaman statis: apa aplikasi ini, alur harian, cara baca prediksi, kamus.
import Link from "next/link";
import { DirBadge, StyleBadge } from "@/components/ui";

const GLOSSARY: [string, string][] = [
  ["Paper trading", "Trading dengan uang palsu untuk menguji strategi. Tidak ada uang sungguhan."],
  ["Jendela / horizon", "Rentang waktu prediksi, dihitung hari bursa (Senin-Jumat)."],
  ["Ketepatan / win-rate", "Persentase prediksi selesai yang arahnya benar."],
  ["RSI", "Indikator 0-100: di bawah 30 = sudah turun banyak (murah), di atas 70 = sudah naik banyak (rawan koreksi)."],
  ["Arus asing", "Investor luar negeri sedang membeli (dana masuk = pertanda baik) atau menjual (dana keluar = pertanda buruk) saham itu."],
  ["IHSG", "Indeks Harga Saham Gabungan — “rapor” seluruh bursa Indonesia."],
  ["Lot", "Satuan beli saham di IDX = 100 lembar."],
  ["Target", "Harga yang diperkirakan tercapai dalam jendela waktu. Tercapai = prediksi benar."],
  ["Fundamental", "Kesehatan perusahaan di balik saham: laba, utang, valuasi, dividen."],
  ["Keyakinan terkalibrasi", "Angka keyakinan sudah dikoreksi ke rekam jejak nyata mesin, bukan klaim mentah AI."],
];

export default function PanduanPage() {
  return (
    <div className="max-w-[820px] mx-auto space-y-8 py-4">
      <section>
        <h2 className="text-2xl font-semibold">Apa aplikasi ini?</h2>
        <div className="text-sm text-txt/90 mt-3 space-y-2.5 leading-relaxed">
          <p>
            Mesin AI yang <b>menganalisis semua saham Bursa Efek Indonesia secara otomatis, 24 jam</b>.
            Dua agen AI (Analis dan Trader) berdebat tentang tiap saham, lalu menghasilkan prediksi:
            arah harga (naik / turun / datar), seberapa yakin, dan dalam berapa hari.
          </p>
          <p>
            Untuk membuktikan dirinya, mesin ini juga <b>berdagang dengan uang palsu</b> (paper trading,
            modal awal Rp100 juta). Semua untung-rugi yang kamu lihat bukan uang sungguhan.
          </p>
          <p className="text-muted">
            Bukan nasihat keuangan. Prediksi bersifat probabilistik — sistem ini alat bantu dan
            eksperimen, bukan jaminan profit.
          </p>
        </div>
      </section>

      <section className="rounded-xl bg-panel border border-line p-5">
        <h2 className="text-lg font-semibold">Mulai dari mana? Kamu tidak perlu melakukan apa pun.</h2>
        <p className="text-sm text-muted mt-1 mb-4">Engine sudah bekerja sendiri. Alur harian yang disarankan:</p>
        <ol className="space-y-4 text-sm">
          {[
            <>
              <b>Pagi (sebelum 09:00 WIB)</b> — buka <Link href="/" className="text-accent hover:underline">Dashboard</Link>.
              Bagian paling atas, <i>Sinyal Hari Ini</i>, menampilkan saham yang diprediksi naik/turun.
              Klik <i>«Kenapa mesin berpikir begitu?»</i> untuk membaca alasan lengkapnya tanpa pindah halaman.
            </>,
            <>
              <b>Penasaran satu saham?</b> — klik sahamnya. Halaman detail menunjukkan grafik harga,
              fundamental perusahaan, riwayat prediksi (benar/salah), dan debat AI utuh di balik keputusan.
              Kamu juga bisa minta analisis baru dengan tombol <i>Analisis ulang</i>.
            </>,
            <>
              <b>Sore (setelah 16:00 WIB)</b> — cek <Link href="/portofolio" className="text-accent hover:underline">Portofolio</Link>{" "}
              untuk hasil trading uang palsu hari itu, dan <Link href="/prediksi" className="text-accent hover:underline">Prediksi</Link>{" "}
              untuk melihat berapa banyak prediksi yang benar.
            </>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="shrink-0 w-7 h-7 rounded-full bg-accent/15 text-accent font-mono font-semibold flex items-center justify-center">{i + 1}</span>
              <div className="leading-relaxed">{step}</div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Cara membaca sebuah prediksi</h2>
        <div className="rounded-xl bg-panel border border-line p-4 mt-3 font-mono text-sm flex items-center gap-2 flex-wrap">
          <DirBadge d="UP" size="lg" /> <span className="font-semibold">BBRI</span> naik ±2,1% dalam 5 hari bursa · keyakinan 62%
        </div>
        <ul className="text-sm space-y-2 mt-3 text-txt/90 leading-relaxed">
          <li><b className="text-up">▲ NAIK</b> / <b className="text-down">▼ TURUN</b> / <b className="text-muted">■ DATAR</b> — arah harga yang diprediksi.</li>
          <li><b>±2,1%</b> — perkiraan besarnya pergerakan sampai target.</li>
          <li><b>dalam 5 hari bursa</b> — jendela waktu (Senin-Jumat, hari libur tidak dihitung).</li>
          <li>
            <b>keyakinan 62%</b> — dari rekam jejak nyata mesin, prediksi seperti ini benar sekitar 62 dari 100 kali.{" "}
            <span className="text-muted">55% = lemah (nyaris lempar koin), 60-65% = lumayan, di atas 70% = jarang dan patut diperhatikan.</span>
          </li>
        </ul>
        <p className="text-sm text-muted mt-3 leading-relaxed">
          Setiap prediksi dievaluasi otomatis saat jatuh tempo — benar atau salah dicatat jujur di halaman{" "}
          <Link href="/prediksi" className="text-accent hover:underline">Prediksi</Link>, dan mesin belajar dari kesalahannya.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Halaman apa untuk apa?</h2>
        <div className="mt-3 space-y-2 text-sm">
          {[
            ["Dashboard", "ringkasan hari ini: sinyal teratas, saham fokus, kondisi pasar, daftar pantauan.", "/"],
            ["Prediksi", "semua prediksi + tingkat ketepatannya: mana benar, mana salah, faktor apa yang bekerja.", "/prediksi"],
            ["Portofolio", "hasil trading uang palsu: posisi, riwayat beli-jual beserta alasan, untung-rugi per hari.", "/portofolio"],
            ["Sistem", "dapur mesin: kesegaran data, pemakaian AI, log aktivitas, pelajaran. Untuk operator; pemula boleh abaikan.", "/sistem"],
          ].map(([name, desc, href]) => (
            <Link key={name} href={href} className="block rounded-lg bg-panel border border-line px-4 py-3 hover:border-accent/50 transition-colors duration-150">
              <b>{name}</b> <span className="text-muted">— {desc}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Saham Fokus &amp; gaya trading</h2>
        <p className="text-sm text-txt/90 mt-3 leading-relaxed">
          Kamu bisa menyuruh mesin memberi perhatian ekstra ke beberapa saham pilihan, masing-masing dengan gaya:
        </p>
        <div className="mt-2 space-y-2 text-sm">
          <div className="rounded-lg bg-panel border border-line px-4 py-3">
            <StyleBadge style="scalp" /> <span className="text-muted">— jual-beli cepat, jendela 1 hari. Mengejar momentum harian, keluar cepat.</span>
          </div>
          <div className="rounded-lg bg-panel border border-line px-4 py-3">
            <StyleBadge style="swing" /> <span className="text-muted">— mengikuti tren beberapa hari, jendela 5 hari. Gaya tengah, default.</span>
          </div>
          <div className="rounded-lg bg-panel border border-line px-4 py-3">
            <StyleBadge style="invest" /> <span className="text-muted">— menilai kelayakan investasi, jendela ±1 bulan. Menimbang fundamental perusahaan (laba, valuasi, dividen) di atas grafik.</span>
          </div>
        </div>
        <p className="text-sm text-muted mt-3 leading-relaxed">
          Mengaturnya: buka file <code className="font-mono text-txt bg-elevated px-1 rounded">.env</code> di folder aplikasi, isi{" "}
          <code className="font-mono text-txt bg-elevated px-1 rounded">FOCUS_TICKERS=BBCA:invest,BBRI:swing,ANTM:scalp</code>, lalu restart engine.
          Saham fokus tampil di panel khusus di Dashboard.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Kamus singkat</h2>
        <dl className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          {GLOSSARY.map(([term, def]) => (
            <div key={term}>
              <dt className="font-semibold">{term}</dt>
              <dd className="text-muted leading-relaxed">{def}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
