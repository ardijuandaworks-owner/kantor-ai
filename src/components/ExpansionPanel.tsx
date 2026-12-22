import { PlusSquare } from 'lucide-react';
import { EXPANSION_DIVISION } from '../config/divisions';

interface ExpansionPanelProps {
  onClose: () => void;
  onOpenOperasional: () => void;
}

export function ExpansionPanel({ onClose, onOpenOperasional }: ExpansionPanelProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      <button
        type="button"
        aria-label="Tutup panel ekspansi"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />
      <aside
        aria-label="Ruang Ekspansi Divisi"
        className="relative z-10 flex max-h-full w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-white/70 bg-[#E5EBF1]/94 shadow-[0_18px_50px_rgba(15,23,42,0.18)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#CDD6E0] px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[#475569]">Area Ekspansi · Sisi Kanan</p>
            <h2 className="mt-0.5 text-lg font-bold text-[#111827]">
              {EXPANSION_DIVISION.zoneLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel ekspansi"
            className="flex h-9 shrink-0 items-center justify-center rounded-lg border border-[#D4DCE5] bg-white/90 px-3 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#11223A]"
          >
            Tutup ke 3D
          </button>
        </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        <p className="text-sm leading-relaxed text-[#43504B]">
          Area ini disiapkan agar Ayyagroup dapat menambah divisi dan karyawan AI baru
          tanpa merombak tata letak kantor 3D maupun alur data operasional yang sudah berjalan.
        </p>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-[#1D2421]">Rencana Modul Divisi</h3>
          <ul className="mt-3 divide-y divide-[#E7E1D7] border-y border-[#E7E1D7]">
            {(EXPANSION_DIVISION.plannedModules ?? []).map((item, idx) => (
              <li key={item} className="flex gap-3 py-3 text-sm text-[#33413C]">
                <span className="font-mono text-xs font-medium text-[#6B726D] tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 rounded-xl border border-[#DFD8CC] bg-white p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1D2421]">
            <PlusSquare className="h-4 w-4 text-[#0F5C4D]" />
            <span>Struktur Konfigurasi Modular</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#52605A]">
            Setiap divisi didefinisikan dalam satu objek pada{' '}
            <code className="rounded bg-[#F0ECE4] px-1.5 py-0.5 font-mono text-[11px] text-[#1D2421]">
              src/config/divisions.ts
            </code>
            , mencakup posisi meja, nama agen, peran, warna aksen, tema layar, dan preset kamera.
          </p>
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={onOpenOperasional}
            className="h-11 w-full rounded-lg bg-[#0F5C4D] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0B473B] focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
          >
            Buka Divisi Operasional
          </button>
        </div>
      </div>
    </aside>
    </div>
  );
}
