export type Lang = 0 | 1;
export type Pair = [string, string];
export const levels: Pair[] = [
  ["Critical", "Kritikal"],
  ["High", "Tinggi"],
  ["Medium", "Sederhana"],
  ["Fair", "Wajar"],
];
type Rule = {
  id: string;
  level: number;
  test: RegExp | ((s: string) => boolean);
  copy: string[][];
};
function rule(
  id: string,
  level: number,
  test: Rule["test"],
  en: string,
  bm: string,
): Rule {
  return { id, level, test, copy: [en.split("|"), bm.split("|")] };
}
function unequal(s: string) {
  if (
    !/notice|notis/i.test(s) ||
    !/(employee|pekerja|resign|berhenti|tenant|penyewa)/i.test(s) ||
    !/(employer|majikan|company|syarikat|landlord|tuan rumah)/i.test(s)
  )
    return false;
  const units: Record<string, number> = {
    day: 1,
    hari: 1,
    week: 7,
    minggu: 7,
    month: 30,
    bulan: 30,
  };
  const nums: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    satu: 1,
    dua: 2,
    tiga: 3,
  };
  const days = Array.from(
    s.matchAll(
      /\b(\d+|one|two|three|satu|dua|tiga)[ -]+(day|week|month|hari|minggu|bulan)s?\b/gi,
    ),
    (m) =>
      (nums[m[1].toLowerCase()] || Number(m[1])) * units[m[2].toLowerCase()],
  );
  return (
    new Set(days).size > 1 ||
    (days.length > 0 &&
      /immediate|serta.merta|without notice|tanpa notis/i.test(s))
  );
}
export const rules = [
  rule(
    "notice",
    1,
    unequal,
    "Unequal notice|The two notice periods appear different. Check section 12 of the Employment Act 1955 for covered employment.|One side may have less time to arrange a replacement.|Both parties shall give the same written notice, subject to applicable law.|Can both parties use the same notice period?|Durations may describe different circumstances. Months are approximated as 30 days.",
    "Notis tidak seimbang|Tempoh notis kedua-dua pihak kelihatan berbeza. Semak seksyen 12 Akta Kerja 1955 bagi pekerjaan yang diliputi.|Satu pihak mungkin kurang masa untuk mencari pengganti.|Kedua-dua pihak hendaklah memberi tempoh notis bertulis yang sama tertakluk kepada undang-undang.|Bolehkah tempoh notis disamakan?|Tempoh mungkin untuk situasi berbeza. Sebulan dianggarkan 30 hari.",
  ),
  rule(
    "competition",
    0,
    (s) =>
      !/no non.compete|tiada larangan|not prohibited|tidak dilarang|free to work/i.test(
        s,
      ) &&
      /non.compete|restraint of trade|(?:shall not|may not|must not|cannot|prohibited|barred).{0,90}(?:compet|rival)|(?:dilarang|tidak (?:boleh|dibenarkan)).{0,90}(?:pesaing|bersaing)|larangan bersaing/i.test(
        s,
      ),
    "Restriction on future work|A restriction on trade warrants review under section 28 of the Contracts Act 1950.|It could deter you from taking another job.|After departure only confidential information remains protected. Future employment is unrestricted.|Can we replace the restriction with confidentiality terms?|Timing, exceptions and legal effect need individual review.",
    "Sekatan kerja seterusnya|Sekatan perdagangan perlu disemak di bawah seksyen 28 Akta Kontrak 1950.|Anda mungkin teragak-agak menerima tawaran lain.|Selepas berhenti hanya maklumat sulit dilindungi. Tiada sekatan kerja baharu.|Bolehkah sekatan diganti dengan syarat kerahsiaan?|Masa, pengecualian dan kesan undang-undang memerlukan semakan khusus.",
  ),
  rule(
    "probation",
    2,
    /probation.{0,100}(extend|discretion|indefinite)|percubaan.{0,100}(lanjut|budi bicara|tanpa had)/i,
    "Probation extension|Management appears able to extend probation.|Confirmation and benefits could be delayed.|Any extension requires written reasons, targets and a final review date.|What is the latest confirmation date?|Check the staff policy for a cap.",
    "Lanjutan percubaan|Pengurusan mungkin boleh melanjutkan percubaan.|Pengesahan dan faedah mungkin tertangguh.|Sebarang lanjutan memerlukan alasan bertulis, sasaran dan tarikh semakan akhir.|Bilakah tarikh akhir pengesahan?|Semak had dalam polisi kakitangan.",
  ),
  rule(
    "overtime",
    1,
    /unpaid overtime|overtime.{0,70}(without|no (extra |additional )?pay|unpaid|not (?:be )?(?:paid|compensated))|lebih masa.{0,60}(tanpa|tidak dibayar|tiada bayaran)/i,
    "Unpaid overtime|Extra work appears to be included without extra pay.|Longer hours reduce effective hourly earnings.|Record and compensate approved overtime at agreed rates meeting statutory requirements.|How will overtime be recorded and paid?|Eligibility depends on duties, pay and applicable employment law.",
    "Kerja lebih masa tanpa bayaran|Kerja tambahan nampaknya tidak dibayar secara berasingan.|Pendapatan efektif sejam mungkin menurun.|Rekod dan bayar kerja lebih masa yang diluluskan pada kadar dipersetujui yang mematuhi undang-undang.|Bagaimana kerja lebih masa direkod dan dibayar?|Kelayakan bergantung pada tugas, gaji dan undang-undang yang terpakai.",
  ),
  rule(
    "wages",
    0,
    (s) =>
      /deduct|potong|memotong/i.test(s) &&
      /salary|wages|gaji/i.test(s) &&
      /any loss|any amount|without|discretion|sebarang|tanpa|sesuka/i.test(s) &&
      !/no deductions|shall not deduct|tiada potongan/i.test(s),
    "Broad wage deductions|The deduction power looks open-ended. Check section 24 of the Employment Act 1955 where applicable.|Take-home pay could fall unexpectedly.|Only lawful deductions may be made with an itemised statement and required approvals.|Which deductions are permitted and documented?|The basis and approvals for a deduction may be elsewhere.",
    "Potongan gaji luas|Kuasa memotong gaji kelihatan luas. Semak seksyen 24 Akta Kerja 1955 jika terpakai.|Gaji bersih mungkin berkurang tanpa dijangka.|Hanya potongan yang sah dengan penyata terperinci dan kelulusan diperlukan dibenarkan.|Potongan manakah dibenarkan dan direkodkan?|Asas dan kelulusan potongan mungkin dinyatakan di tempat lain.",
  ),
  rule(
    "personal",
    1,
    (s) =>
      !/exclud|except personal|tidak termasuk|dikecualikan/i.test(s) &&
      /(intellectual property|copyright|\bIP\b|harta intelek|hak cipta).{0,90}(personal|unrelated|outside work|peribadi|di luar waktu)/i.test(
        s,
      ),
    "Personal intellectual property|Ownership language reaches beyond job duties.|You may lose rights to side projects.|Only work created within assigned duties transfers. Prior and personal work is excluded.|Can we list excluded projects?|Check for exclusions in the schedules.",
    "Harta intelek peribadi|Pemilikan mungkin melangkaui skop kerja.|Anda mungkin kehilangan hak projek sampingan.|Hanya hasil tugas rasmi dipindahkan. Projek terdahulu dan peribadi dikecualikan.|Bolehkah kita senaraikan projek terkecuali?|Semak pengecualian dalam lampiran.",
  ),
  rule(
    "deposit",
    0,
    (s) =>
      /deposit|security sum|wang cagaran/i.test(s) &&
      /loses|lesap|forfeit|non.refundable|hangus|dirampas|dilucut|tidak (?:akan )?dikembalikan/i.test(
        s,
      ) &&
      !/not (?:be )?forfeit|tidak (?:akan )?(?:hangus|dirampas)|cannot be forfeited/i.test(
        s,
      ),
    "Loss of deposit|The deposit may be retained regardless of actual loss.|Even a small breach could cost the full deposit.|Return the balance within 14 days, deducting only documented arrears or damage beyond normal wear.|Can deductions be limited to proven costs?|Check the refund conditions and evidence requirements.",
    "Kehilangan deposit|Deposit mungkin ditahan tanpa mengambil kira kerugian sebenar.|Pelanggaran kecil boleh menyebabkan kehilangan seluruh deposit.|Pulangkan baki dalam 14 hari selepas menolak tunggakan atau kerosakan terbukti selain haus biasa.|Bolehkah potongan dihadkan kepada kos terbukti?|Semak syarat pemulangan dan bukti diperlukan.",
  ),
  rule(
    "repairs",
    1,
    (s) =>
      /tenant|penyewa/i.test(s) &&
      /all repairs|major.{0,40}repair|structural|semua pembaikan|kerosakan struktur/i.test(
        s,
      ) &&
      !/not responsible|tidak bertanggungjawab|landlord shall|tuan rumah hendaklah/i.test(
        s,
      ),
    "Major repair costs|The tenant may bear structural repair costs.|An existing defect could lead to a large bill.|The landlord covers structural defects. The tenant covers damage caused by their negligence.|Who pays for major repairs and existing defects?|Check the inventory and any cost cap.",
    "Kos pembaikan besar|Penyewa mungkin perlu membayar pembaikan struktur.|Kecacatan lama boleh menyebabkan bil tinggi.|Tuan rumah menanggung kecacatan struktur. Penyewa menanggung kerosakan akibat kecuaian sendiri.|Siapa menanggung pembaikan besar dan kecacatan lama?|Semak inventori dan had kos.",
  ),
  rule(
    "exit",
    2,
    /early termination|early exit|penamatan awal|keluar awal/i,
    "Early exit conditions|Leaving early is subject to special terms.|You may owe rent after moving out.|Permit early exit with 30 days’ written notice and a documented final settlement.|What do I owe if I leave early?|The clause may already allow a fair exit.",
    "Syarat keluar awal|Keluar awal tertakluk kepada syarat tertentu.|Sewa mungkin perlu dibayar selepas berpindah.|Benarkan keluar awal dengan notis bertulis 30 hari dan penyelesaian akhir direkodkan.|Apa yang perlu dibayar jika keluar awal?|Klausa mungkin sudah membenarkan keluar secara adil.",
  ),
  rule(
    "rent",
    1,
    (s) =>
      /increase.{0,15}rent|raise rent|rent increase|menaikkan sewa|kenaikan sewa/i.test(
        s,
      ) && /any time|without|discretion|bila.bila|tanpa|budi bicara/i.test(s),
    "Unilateral rent increase|Rent may change without agreement.|Monthly housing costs could exceed your budget.|Rent stays fixed until renewal. Changes require written agreement.|Can we fix rent for the full term?|Check if this applies only at renewal.",
    "Kenaikan sewa sepihak|Sewa mungkin berubah tanpa persetujuan.|Kos bulanan mungkin melebihi bajet.|Sewa kekal hingga pembaharuan. Perubahan memerlukan persetujuan bertulis.|Bolehkah kadar sewa dikekalkan sepanjang tempoh?|Semak jika ini hanya untuk pembaharuan.",
  ),
  rule(
    "entry",
    1,
    (s) =>
      /enter|access|masuk/i.test(s) &&
      /without.{0,15}notice|any time|tanpa notis|bila.bila/i.test(s) &&
      !/emergency|kecemasan/i.test(s),
    "Entry without notice|Access may be allowed without warning.|Unexpected inspections could disrupt your privacy.|Except in emergencies, agree on a time with at least 24 hours’ written notice.|Can we agree on notice before entry?|Emergency exceptions may be defined separately.",
    "Masuk tanpa notis|Akses mungkin dibenarkan tanpa amaran.|Pemeriksaan mengejut boleh mengganggu privasi.|Kecuali kecemasan, persetujui masa dengan notis bertulis sekurang-kurangnya 24 jam.|Bolehkah kita tetapkan notis sebelum masuk?|Pengecualian kecemasan mungkin ditakrif berasingan.",
  ),
  rule(
    "scope",
    1,
    (s) =>
      !/separate.{0,18}(quotation|fee)|sebut harga berasingan|change order/i.test(
        s,
      ) &&
      /outside.{0,16}scope|additional work.{0,30}(free|no extra)|di luar skop|kerja tambahan.{0,30}tanpa/i.test(
        s,
      ),
    "Extra work|The scope may grow without a fee adjustment.|Unplanned work can displace paying projects.|Extra work requires a signed change order with a fee and deadline.|How will additional tasks be priced?|Check whether a change process already applies.",
    "Kerja tambahan|Skop mungkin bertambah tanpa pelarasan caj.|Kerja tidak dirancang boleh menjejaskan projek lain.|Kerja tambahan memerlukan persetujuan bertulis tentang caj dan tarikh akhir.|Bagaimana harga tugasan tambahan ditetapkan?|Semak jika proses perubahan sudah wujud.",
  ),
  rule(
    "revisions",
    1,
    (s) =>
      !/no unlimited|tiada (pindaan|semakan|perubahan) tanpa had/i.test(s) &&
      /unlimited (?:rounds of )?(revisions|changes|edits)|(?:pindaan|semakan|perubahan) tanpa had/i.test(
        s,
      ),
    "Unlimited revisions|No clear revision cap appears here.|Repeated edits could delay completion.|Include two revision rounds. Quote further rounds separately.|Can we cap the included revisions?|A time limit may appear elsewhere.",
    "Pindaan tanpa had|Had pindaan tidak jelas di sini.|Suntingan berulang mungkin melambatkan projek.|Sertakan dua pusingan pindaan. Beri sebut harga berasingan untuk tambahan.|Bolehkah kita hadkan bilangan pindaan?|Had masa mungkin dinyatakan di tempat lain.",
  ),
  rule(
    "payment",
    2,
    /no (?:upfront )?deposit|without (?:a )?deposit|tanpa deposit|tiada deposit|(?:payment|invoice|bayaran|invois).{0,40}(?:[6-9]\d|\d{3}) (?:days|hari)/i,
    "Payment delay|Payment may be deferred or lack an advance.|You may finance the work yourself.|Pay 30% on booking and the balance within 14 days of delivery.|Can we agree on a deposit and invoice due date?|Payment milestones could reduce the exposure.",
    "Bayaran tertangguh|Bayaran mungkin lewat atau tiada pendahuluan.|Anda mungkin membiayai kerja sendiri.|Bayar 30% semasa tempahan dan baki dalam 14 hari selepas serahan.|Bolehkah kita tetapkan deposit dan tarikh bayaran invois?|Bayaran berperingkat boleh mengurangkan risiko.",
  ),
  rule(
    "transfer",
    0,
    (s) =>
      !/not (?:transfer|pass)|tidak (?:berpindah|dipindah)/i.test(s) &&
      /(copyright|intellectual property|\bIP\b|hak cipta|harta intelek).{0,100}(before.{0,15}payment|upon creation|on creation|sebelum.{0,15}(bayaran|dibayar)|sebaik dicipta)/i.test(
        s,
      ),
    "Rights transfer before payment|Ownership may pass before the invoice is settled.|You could lose leverage over unpaid work.|Rights to approved deliverables transfer only after cleared payment in full.|Can rights transfer only after full payment?|A licence and a transfer can have different effects.",
    "Hak berpindah sebelum bayaran|Pemilikan mungkin berpindah sebelum invois dijelaskan.|Kuasa rundingan bagi kerja belum dibayar boleh berkurang.|Hak hasil akhir yang diluluskan hanya berpindah selepas bayaran penuh diterima.|Bolehkah hak dipindah hanya selepas bayaran penuh?|Lesen dan pindah milik boleh memberi kesan berbeza.",
  ),
  rule(
    "termination",
    1,
    /(terminate|cancel).{0,80}(without (?:any )?(?:compensation|payment)|no kill fee)|(?:tamat|menamat|batal).{0,80}tanpa (?:pampasan|bayaran)/i,
    "Cancellation without compensation|Cancellation appears to leave completed work unpaid.|Committed time and expenses may be lost.|On cancellation pay for completed work and agreed non-refundable costs.|What is paid if the project stops midway?|Check the settlement and breach provisions.",
    "Pembatalan tanpa pampasan|Kerja siap mungkin tidak dibayar apabila kontrak dibatalkan.|Masa dan perbelanjaan mungkin tidak diganti.|Jika dibatalkan, bayar kerja siap dan kos dipersetujui yang tidak boleh dipulangkan.|Apa yang dibayar jika projek dihentikan separuh jalan?|Semak peruntukan penyelesaian dan pelanggaran.",
  ),
  rule(
    "indemnity",
    0,
    (s) =>
      /indemn|tanggung rugi|menanggung rugi|ganti rugi|liabilit/i.test(s) &&
      /unlimited|without limit|all claims|any and all|tanpa had|semua tuntutan/i.test(
        s,
      ),
    "Uncapped liability|Liability may extend to a wide range of claims.|A claim could exceed the contract value.|Limit liability to proven direct loss caused by fault, capped at fees paid where permitted.|Can we cap liability and exclude indirect loss?|Insurance and carve-outs need separate review.",
    "Liabiliti tanpa had|Liabiliti mungkin merangkumi pelbagai tuntutan.|Tuntutan boleh melebihi nilai kontrak.|Hadkan liabiliti kepada kerugian langsung terbukti akibat kesalahan, setakat fi dibayar jika dibenarkan.|Bolehkah liabiliti dihadkan dan kerugian tidak langsung dikecualikan?|Insurans dan pengecualian perlu disemak berasingan.",
  ),
  rule(
    "fair",
    3,
    /entitled to.{0,22}paid annual leave|berhak.{0,25}cuti tahunan berbayar|shall provide receipts|hendaklah menyediakan resit|shall supply approved|hendaklah memberikan teks|after full payment|selepas bayaran penuh/i,
    "Express commitment|This term states a specific benefit or commitment.|A written promise helps resolve disagreements.|Keep the commitment and record the delivery date and responsible party.|Can we confirm this in writing?|Other clauses could qualify this promise.",
    "Komitmen nyata|Terma ini menyatakan manfaat atau komitmen khusus.|Janji bertulis membantu menyelesaikan pertikaian.|Kekalkan komitmen dan rekod tarikh serta pihak bertanggungjawab.|Bolehkah kita sahkan secara bertulis?|Klausa lain mungkin mengehadkan janji ini.",
  ),
];
