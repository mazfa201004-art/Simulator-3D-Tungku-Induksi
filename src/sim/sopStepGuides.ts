/**
 * Panduan Resmi Cara & Ketentuan Pelaksanaan SOP PT. Coppal Utama Indomelt (No. ST/M/ENG/09/00)
 * Selaras dengan urutan operasional Langkah 1 s.d. Langkah 20 Simulator 3D Pengoperasian Tungku Induksi (Kapasitas 250 kg).
 */

export interface SopProvisionGuide {
  stepNumber: number;
  tahapCode: string;
  title: string;
  cara: string;
  ketentuan: string[];
}

export type DirectObjectGuideId =
  | 'estop-cabinet'
  | 'panel-breaker'
  | 'cooling-tower-switch'
  | 'cooling-pump-switch'
  | 'hook-pyrometer'
  | 'hook-shovel'
  | 'hook-skimmer'
  | 'tilt-pendant-holster'
  | 'crane-remote-holster';

export interface DirectObjectGuide {
  id: DirectObjectGuideId;
  stepNumber: number;
  badgeText: string;
  title: string;
  cara: string;
  ketentuan: string[];
  confirmHint: string;
}

export const SOP_PROVISION_GUIDES: Record<number, SopProvisionGuide> = {
  1: {
    stepNumber: 1,
    tahapCode: 'Langkah 1',
    title: 'Pemakaian 5 Alat Pelindung Diri (APD) Peleburan Logam',
    cara: 'Klik masing-masing dari 5 kategori APD di Rak Pojok APD untuk membaca Cara & Ketentuan Pakai, lalu klik sekali lagi pada item tersebut untuk mengenakannya hingga lengkap [5/5].',
    ketentuan: [
      'Mengenakan Helm Keselamatan tegak lurus, mengunci knop ratchet & tali dagu, serta menurunkan visor polikarbonat tahan panas penuh di area tungku agar wajah terlindung dengan visibilitas tetap jernih.',
      'Memasang Respirator filter ganda (debu silika SiO2 & uap logam) dengan uji kekedapan (fit check) beserta safety goggles anti-kabut rapat.',
      'Mengenakan Wearpack katun tahan api resleting penuh tertutup Apron kulit aluminized kering hingga bawah lutut.',
      'Memakai Sarung Tangan kulit/Kevlar tahan panas bermanset panjang (15-20 cm) yang utuh dan 100% kering di bagian dalam.',
      'Memakai Sepatu Boot pengecoran slip-on steel toe 200 J bersama pelindung betis (spats) tertutup ujung bawah celana wearpack.',
    ],
  },
  2: {
    stepNumber: 2,
    tahapCode: 'Langkah 2',
    title: 'Identifikasi Surat Perintah Kerja (SPK / Job Order 250 kg)',
    cara: 'Baca dokumen SPK di meja kerja sebelum operasi peleburan dimulai lalu sematkan tiket SPK ke layar HUD.',
    ketentuan: [
      'Mengikuti spesifikasi SPK kapasitas 250 kg sesuai standar JIS G5501 (FC 150 target 1390°C, FC 250 target 1420°C, FC 300 target 1450°C) atau JIS G5502 (FCD 450 target 1510°C + FeSiMg 2,2 kg, FCD 500 target 1520°C + FeSiMg 2,5 kg) dengan toleransi ±20°C.',
      'Mencatat jenis material (FC atau FCD), rincian takaran kilogram ketujuh komponen muatan kapasitas 250 kg, serta kebutuhan inokulan FeSiMg di dasar ladel khusus order FCD.',
      'Menetapkan angka target suhu tapping SPK sebagai acuan pengendalian mutu peleburan.',
    ],
  },
  3: {
    stepNumber: 3,
    tahapCode: 'Langkah 3',
    title: 'Inspeksi Fisik Refraktori Krusibel, Elektroda Grounding, dan Cetakan Pasir',
    cara: 'Periksa secara visual kondisi krusibel tanur dari atas dek serta cetakan pasir di area penuangan sebelum tanur dialiri listrik.',
    ketentuan: [
      'Memastikan ketebalan refraktori silika/alumina pada dasar dan dinding krusibel berada di atas batas aman > 75% serta bebas retakan tembus atau erosi untuk mencegah kebocoran logam cair ke koil tembaga.',
      'Memverifikasi elektroda sensor ground leakage di dasar krusibel berstatus normal.',
      'Memastikan alur bibir moncong tuang (spout) bersih dari terak beku.',
      'Memastikan rongga cetak, cawan tuang (pouring basin), dan saluran riser cetakan pasir di area pouring bay kering dan bersih serta mencatat hasilnya pada lembar inspeksi.',
    ],
  },
  4: {
    stepNumber: 4,
    tahapCode: 'Langkah 4',
    title: 'Pemeriksaan Kesiapan Tabung APAR dan Tombol Emergency Stop',
    cara: 'Periksa jarum manometer pada leher tabung APAR di dinding serta periksa langsung posisi kepala tombol Emergency Stop pada panel kabinet kontrol tanur.',
    ketentuan: [
      'Memastikan tabung APAR (Dry Chemical Powder ABC 6,0 kg) bertekanan gas pendorong pada Zona Hijau Normal (14,0-18,0 Bar; standar 16,5 Bar / 240 PSI) dengan pin pengunci, segel, dan selang nozzle utuh.',
      'Memastikan tombol jamur merah Emergency Stop pada kabinet tanur dalam posisi bebas (unlatched) agar sirkuit interlock siap dihubungkan, atau memutarnya searah panah (twist-to-release) lalu menekan tombol RESET bila terkunci.',
      'Mengoperasikan APAR menggunakan metode PASS (Pull tarik pin, Aim arahkan ke pangkal api jarak 2-3 m, Squeeze tekan tuas, Sweep sapukan merata kiri-kanan) bila terjadi kebakaran.',
    ],
  },
  5: {
    stepNumber: 5,
    tahapCode: 'Langkah 5',
    title: 'Menghidupkan Listrik pada Panel Utama (SOP Bagian A Langkah 1)',
    cara: 'Berdiri di depan Box Panel Breaker Listrik Utama di dinding belakang lalu dorong tuas handle MCCB 380V ke posisi atas (ON) hingga mengunci.',
    ketentuan: [
      'Memastikan seluruh pemeriksaan K3 pra-operasi telah terpenuhi sebelum menyalakan daya listrik.',
      'Mengenakan sarung tangan kering dan memastikan area lantai panel dalam kondisi kering.',
      'Memastikan potensiometer daya kabinet berada di posisi 0 kW.',
      'Memverifikasi ketiga lampu indikator fasa R (Merah), S (Kuning), dan T (Hijau) menyala terang secara lengkap guna mencegah kegagalan satu fasa (single-phasing).',
    ],
  },
  6: {
    stepNumber: 6,
    tahapCode: 'Langkah 6',
    title: 'Menghidupkan Menara Pendingin / Cooling Tower (SOP Bagian A Langkah 2)',
    cara: 'Dorong tuas pada Box Saklar Cooling Tower di dinding utilitas ke arah atas (posisi ON) hingga terkunci.',
    ketentuan: [
      'Menghidupkan unit cooling tower setelah panel listrik utama aktif dan sebelum tanur diberi beban pemanasan.',
      'Memastikan kipas ekstraksi menara pendingin beroperasi normal agar kalor dari air sirkulasi kumparan tembaga dapat dilepaskan secara kontinu ke atmosfer terbuka.',
    ],
  },
  7: {
    stepNumber: 7,
    tahapCode: 'Langkah 7',
    title: 'Menghidupkan Pompa Sistem Cooling dan Pemeriksaan Tekanan Air',
    cara: 'Naikkan tuas pada Box Saklar Pompa Sistem Cooling ke posisi atas (ON) sambil mengamati Manometer Tekanan Air di saluran pipa samping saklar.',
    ketentuan: [
      'Memastikan jarum penunjuk manometer air naik stabil di Zona Hijau minimal >= 2,5 Bar (tekanan operasional normal 3,2 Bar).',
      'Memastikan temperatur air pendingin berada di bawah < 35°C.',
      'Memastikan lampu indikator WATER pada kabinet kontrol tanur menyala hijau sebagai prasyarat sistem interlock agar daya inverter tidak terputus otomatis dan mencegah pipa koil tembaga meleleh.',
    ],
  },
  8: {
    stepNumber: 8,
    tahapCode: 'Langkah 8',
    title: 'Mengaktifkan Saklar Control Power pada Panel Kabinet Tanur',
    cara: 'Putar kenop saklar selektor Control Power pada panel kabinet kontrol tanur sejauh 90° searah jarum jam ke arah kanan (posisi ON).',
    ketentuan: [
      'Mengaktifkan Control Power hanya setelah tekanan air pendingin stabil (>= 2,5 Bar) dan potensiometer daya berada pada posisi 0 kW.',
      'Memastikan pembacaan voltmeter kontrol menunjuk 380 V.',
      'Memastikan lampu indikator POWER dan WATER menyala hijau sedangkan lampu indikator FAULT dan O-TEMP dalam kondisi padam.',
    ],
  },
  9: {
    stepNumber: 9,
    tahapCode: 'Langkah 9',
    title: 'Menyalakan Inverter Daya Utama / Tombol Hijau AC ON',
    cara: 'Tekan tombol push-button hijau AC ON (START / POWER) pada panel kabinet kontrol tanur satu kali secara mantap.',
    ketentuan: [
      'Menyalakan rangkaian daya utama (Sirkuit AC No. 1) dan inverter frekuensi menengah 1.000 Hz hanya setelah Control Power aktif (380 V).',
      'Memastikan posisi potensiometer masih berada di titik minimum (0 kW) agar kontaktor daya terhubung tanpa lonjakan beban mendadak.',
      'Memastikan kontaktor daya mengunci sempurna dan indikator operasi inverter menyala aktif (RUN / OSCILLATING).',
    ],
  },
  10: {
    stepNumber: 10,
    tahapCode: 'Langkah 10',
    title: 'Pemanasan Awal Refraktori (Pre-heating) Mulai dari 10 kW',
    cara: 'Putar knob potensiometer daya (POWER SET) searah jarum jam secara perlahan hingga indikator daya menunjuk tepat pada angka 10 kW.',
    ketentuan: [
      'Mengawali setiap penyalaan tanur dari kondisi dingin dengan pemanasan awal (pre-heating) pada daya rendah 10 kW (~7% kapasitas) agar dinding refraktori krusibel memuai bertahap dan tidak retak akibat kejutan termal (thermal shock cracking).',
      'Memastikan lampu indikator IF RUN menyala hijau.',
      'Mempertahankan daya rendah 10 kW tersebut hingga timer pemanasan awal selesai dan dinding krusibel hangat merata sebelum pemuatan penuh.',
    ],
  },
  11: {
    stepNumber: 11,
    tahapCode: 'Langkah 11',
    title: 'Penimbangan Komposisi Bahan Muatan dan Paduan Kapasitas 250 kg',
    cara: 'Timbang bahan muatan dasar pada timbangan lantai di depo bahan baku dan takar bahan paduan sesuai angka pada lembar SPK.',
    ketentuan: [
      'Menimbang satu per satu berat (kg) Pig Iron, Steel Scrap, dan Return Scrap serta menakar Carburizer, FeSi 75%, FeMn, dan Nodulariser FeSiMg khusus FCD sesuai takaran SPK kapasitas 250 kg.',
      'Menjaga batas total muatan 235-255 kg dengan toleransi penimbangan ±5% guna menjamin ketepatan Carbon Equivalent dan mutu metalurgi coran.',
      'Mencatat seluruh hasil penimbangan secara akurat pada lembar formulasi muatan (Heat Formulation Sheet).',
    ],
  },
  12: {
    stepNumber: 12,
    tahapCode: 'Langkah 12',
    title: 'Penyortiran Fisik Skrap Logam Bebas Air, Oli Pelumas, dan Rongga Tertutup',
    cara: 'Periksa secara fisik seluruh tumpukan skrap di meja sortir sebelum dimuat lalu singkirkan skrap terkontaminasi ke dalam wadah karantina pengeringan (drying bin).',
    ketentuan: [
      'Memastikan bahan muatan yang masuk ke krusibel 100% kering bebas air atau embun untuk mencegah ekspansi uap air 1.600x lipat pemicu steam explosion.',
      'Memastikan seluruh skrap bebas oli atau gemuk pelumas hidrokarbon guna mencegah semburan api dan gas Hidrogen (H2) penyebab cacat pinhole porosity.',
      'Memastikan tidak ada potongan tabung atau pipa berongga yang tertutup rapat guna mencegah ledakan tekanan ruang tertutup.',
    ],
  },
  13: {
    stepNumber: 13,
    tahapCode: 'Langkah 13',
    title: 'Pemasukan Muatan Berurutan 3 Lapis (Sequential Charging) ke Dalam Krusibel',
    cara: 'Masukkan 250 kg bahan muatan ke dalam krusibel secara hati-hati dalam 3 lapis berurutan dari bawah ke atas.',
    ketentuan: [
      'Memasukkan balok padat Pig Iron (Starting Block) pada Lapis 1 (Dasar 0-55%) tanpa membentur dinding refraktori untuk memaksimalkan kopling fluks magnetik dasar dan membentuk kolam lelehan awal (molten heel).',
      'Memasukkan potongan Steel Scrap dan Return Scrap di atasnya pada Lapis 2 (Tengah 55-95%) saat bagian dasar mulai mencair guna mencegah skrap tersangkut menggantung (scrap bridging).',
      'Menaburkan Carburizer serta Ferroalloy (FeSi 75%, FeMn) pada Lapis 3 (Atas 95-100%) ke permukaan kolam lelehan panas agar tidak habis teroksidasi (burn-off loss), sedangkan FeSiMg khusus FCD ditempatkan di dasar ladel.',
    ],
  },
  14: {
    stepNumber: 14,
    tahapCode: 'Langkah 14',
    title: 'Penaikan Daya Bertahap hingga 150 kW / Pull Power (SOP Bagian A Langkah 8)',
    cara: 'Putar knob potensiometer daya (POWER SET) pada panel kabinet kontrol secara bertahap dari 10 kW menuju daya penuh 150 kW (Pull Power).',
    ketentuan: [
      'Menaikkan daya pemanasan secara bertahap melewati 50 kW dan 100 kW hingga mencapai daya lebur maksimum 150 kW (100% Pull Power) guna menjaga kestabilan beban arus inverter.',
      'Memantau tekanan air pendingin secara terus-menerus agar tetap >= 2,5 Bar.',
      'Mempertahankan daya hingga seluruh 250 kg muatan mencair sempurna, teraduk homogen oleh gaya elektromagnetik Lorentz (meniscus stirring), serta mencapai kisaran temperatur target SPK.',
    ],
  },
  15: {
    stepNumber: 15,
    tahapCode: 'Langkah 15',
    title: 'Pengikatan Terak dengan Koagulan (Deslagging) dan Uji Sampel Komposisi',
    cara: 'Taburkan serbuk koagulan secara merata di permukaan cairan logam memakai sekop lalu serok seluruh kerak terak keluar ke dalam slag pot menggunakan serokan terak.',
    ketentuan: [
      'Menaburkan serbuk koagulan (Drosan/Perlite) menggunakan sekop dengan takaran standar ~1,0 kg (0,4% dari 250 kg) hingga lapisan terak oksida menggumpal menjadi kerak kental.',
      'Mengangkat dan membuang seluruh kerak terak memakai tongkat pengeruk (skimmer) ke dalam slag pot hingga permukaan cairan 100% bersih guna mencegah cacat inklusi terak (slag inclusion).',
      'Memverifikasi sampel cairan untuk pemeriksaan komposisi kimia serta menggantungkan kembali sekop dan serokan pada rak gantungan.',
    ],
  },
  16: {
    stepNumber: 16,
    tahapCode: 'Langkah 16',
    title: 'Pengukuran Temperatur Cairan dengan Immersion Pyrometer',
    cara: 'Turunkan daya kabinet ke Holding Power (~35 kW), naik tangga ke atas panggung dan berdiri di depan pagar tungku induksi menghadap krusibel, celupkan ujung sensor keramik Immersion Pyrometer tegak lurus ke tengah cairan logam bebas terak, lalu gantungkan kembali tangkainya ke Hook 1 rak penyangga.',
    ketentuan: [
      'Menurunkan potensiometer ke kondisi daya tahan (holding power 30-40 kW / ~35 kW) agar gejolak cairan tenang dan berdiri di atas dek panggung depan tungku induksi dengan visor polikarbonat tahan panas tertutup penuh.',
      'Mencelupkan sensor sedalam 10-15 cm ke tengah cairan logam tanpa menyentuh dinding krusibel selama 2-4 detik hingga bel indikator (BEEP) berbunyi dan angka temperatur mengunci.',
      'Mengizinkan tapping hanya apabila suhu berada dalam rentang target SPK (±20°C): FC 150 = 1390°C, FC 250 = 1420°C, FC 300 = 1450°C, FCD 450 = 1510°C, atau FCD 500 = 1520°C, lalu menggantungkan kembali pirometer secara manual ke Hook 1.',
    ],
  },
  17: {
    stepNumber: 17,
    tahapCode: 'Langkah 17',
    title: 'Pemanasan Awal Ladel (Preheating) dan Tapping Hidrolik via Remot COB-61',
    cara: 'Posisikan ladel preheated tepat di depan bawah moncong tuang (spout) tanur lalu operasikan tombol TUANG (POUR) dan TEGAK (RETURN) pada remot gantung COB-61.',
    ketentuan: [
      'Memastikan ladel penuang telah dipanaskan awal (preheated > 600°C hingga merah membara dan kering mutlak) guna mencegah steam explosion maupun pembekuan dini logam cair (skull).',
      'Memastikan inokulan FeSiMg (2,2-2,5 kg) telah ditempatkan di kantung dasar ladel khusus order FCD serta sistem hidrolik kemiringan tanur (HPU & Tilt Permit) dalam kondisi siap (READY) pada daya <= 40 kW.',
      'Menekan dan menahan tombol panah bawah TUANG (POUR) untuk memiringkan tanur secara hidrolik hingga ladel terisi penuh (minimal >= 60%-100%) lalu menekan dan menahan tombol panah atas TEGAK (RETURN) hingga tanur kembali tegak sempurna pada sudut 0°.',
    ],
  },
  18: {
    stepNumber: 18,
    tahapCode: 'Langkah 18',
    title: 'Penuangan Kontinu dari Ladel ke Cetakan Pasir dan Parkir Ladel ke Area Standby',
    cara: 'Angkut ladel menggunakan derek gantung via remot Telecrane F24-6D ke atas cawan tuang cetakan pasir, tuang cairan memakai roda kemudi ladel, lalu kembalikan ladel ke Area Standby.',
    ketentuan: [
      'Mengoperasikan 6 tombol arah pada remot Telecrane F24-6D (Bridge Maju + Trolley Kanan) untuk memposisikan moncong ladel tepat di atas cawan tuang cetakan pasir di kanan-depan tanur [X: 2,2 m, Z: 4,8 m].',
      'Memutar roda kemudi ladel (Steering Handwheel, sudut tuang >= 26°-90°) secara halus dan menjaga aliran logam cair masuk secara kontinu tanpa terputus hingga cetakan penuh 100% guna mencegah cacat cold shut dan misrun.',
      'Memutar kembali kemudi ladel ke posisi tegak (0°) dan menggerakkan derek mengembalikan ladel ke titik parkir semula di Area Standby [X: 4,0 m, Z: 0,0 m] agar tidak ada beban panas menggantung di jalur kerja.',
    ],
  },
  19: {
    stepNumber: 19,
    tahapCode: 'Langkah 19',
    title: 'Pemadaman Berurutan Sistem Daya Tanur Tanpa Beban (SOP Bagian B Langkah 1-4)',
    cara: 'Matikan panel kabinet daya tanur dan panel utilitas listrik secara berurutan dari hilir ke hulu sambil membiarkan saklar pompa pendingin tetap menyala.',
    ketentuan: [
      'Melakukan pemadaman berurutan dari hilir ke hulu pada kondisi tanpa beban (zero-load) dengan memutar knob potensiometer daya (POWER SET) turun penuh ke posisi 0 kW (0%).',
      'Menekan tombol push-button merah AC OFF (STOP / OFF, Sirkuit AC No. 2) hingga osilasi inverter berhenti lalu memutar saklar Control Power ke posisi OFF.',
      'Menurunkan tuas Box Saklar Cooling Tower ke posisi OFF lalu menurunkan handle Box Panel Breaker Listrik Utama (MCCB) ke posisi OFF.',
      'Mematuhi larangan mutlak SOP bahwa tuas Box Saklar Pompa Sistem Cooling DILARANG DIMATIKAN pada langkah ini dan wajib tetap pada posisi atas (ON) mengalirkan air.',
    ],
  },
  20: {
    stepNumber: 20,
    tahapCode: 'Langkah 20',
    title: 'Sirkulasi Pompa Sistem Cooling Pasca-Operasi ± 5 Jam dan Pemadaman Akhir Pompa',
    cara: 'Biarkan Box Saklar Pompa Sistem Cooling tetap menyala (ON) pasca-peleburan selama ± 5 jam lalu turunkan tuasnya ke posisi bawah (OFF) setelah pendinginan selesai.',
    ketentuan: [
      'Mempertahankan sirkulasi air pendingin secara kontinu pada tekanan 3,2 Bar selama ± 5 jam pasca-peleburan sesuai ketentuan wajib SOP PT. Coppal Utama Indomelt Bagian B Langkah 4.',
      'Memantau penurunan temperatur koil tembaga hingga aman < 45°C dan panas sisa dinding refraktori terdisipasi guna mencegah mendidihnya air di dalam koil serta kerusakan isolasi atau pelelehan pipa tembaga.',
      'Menurunkan tuas Box Saklar Pompa Sistem Cooling ke posisi bawah (OFF) hanya setelah batas waktu ± 5 jam dan suhu aman tercapai untuk mengakhiri seluruh rangkaian operasi.',
    ],
  },
};

export const DIRECT_OBJECT_GUIDES: Record<DirectObjectGuideId, DirectObjectGuide> = {
  'estop-cabinet': {
    id: 'estop-cabinet',
    stepNumber: 4,
    badgeText: 'LANGKAH 4 • K3 DARURAT',
    title: 'Tombol Jamur Merah Emergency Stop (Twist-to-Release)',
    cara: 'Periksa posisi kepala tombol jamur merah Emergency Stop pada pintu kanan kabinet kontrol GW-IF sebelum menyalakan daya listrik.',
    ketentuan: [
      'Pastikan kepala tombol jamur merah berada dalam posisi bebas terangkat (unlatched) agar sirkuit pengaman utama siap dihubungkan.',
      'Apabila tombol terkunci masuk (tripped), putar kepala tombol searah panah (twist-to-release) lalu tekan tombol RESET pada kabinet.',
      'Saat operasi darurat, tekan penuh tombol jamur merah ini untuk memutus seketika seluruh daya inverter dan kemiringan hidrolik.',
    ],
    confirmHint: 'Klik sekali lagi pada Tombol E-Stop 3D atau tekan tombol Verifikasi di bawah untuk mencatat kesiapan E-Stop.',
  },
  'panel-breaker': {
    id: 'panel-breaker',
    stepNumber: 5,
    badgeText: 'LANGKAH 5 • KELISTRIKAN 380V',
    title: 'Box Panel Breaker Listrik Utama (MCCB 380V 3-Fasa)',
    cara: 'Berdiri di depan Box Panel Breaker Listrik Utama lalu dorong tuas handle MCCB 380V ke posisi atas (ON) saat start-up, atau turunkan ke OFF saat shutdown setelah Cooling Tower mati.',
    ketentuan: [
      'Pastikan 5 APD lengkap, sarung tangan kering, lantai area panel kering, dan potensiometer daya kabinet berada di 0 kW.',
      'Verifikasi ketiga lampu indikator fasa R (Merah), S (Kuning), dan T (Hijau) menyala lengkap (380V) guna mencegah kegagalan satu fasa (single-phasing).',
      'Saat shutdown (Langkah 19), matikan breaker ini hanya setelah potensiometer 0 kW, AC OFF ditekan, dan Saklar Cooling Tower diturunkan ke OFF.',
    ],
    confirmHint: 'Klik sekali lagi pada Box Panel Breaker 3D untuk menggerakkan tuas MCCB.',
  },
  'cooling-tower-switch': {
    id: 'cooling-tower-switch',
    stepNumber: 6,
    badgeText: 'LANGKAH 6 • SIRKULASI KALOR',
    title: 'Box Saklar Menara Pendingin (Cooling Tower)',
    cara: 'Dorong tuas pada Box Saklar Cooling Tower ke arah atas (posisi ON) hingga terkunci sebelum mengaktifkan pompa koil dan beban pemanasan.',
    ketentuan: [
      'Hidupkan unit cooling tower segera setelah Panel Breaker Listrik Utama 380V aktif.',
      'Pastikan kipas ekstraksi menara pendingin berputar normal agar kalor air sirkulasi kumparan tembaga terbuang kontinu ke atmosfer.',
      'Saat shutdown (Langkah 19), turunkan tuas ke OFF hanya setelah potensiometer 0 kW dan tombol merah AC OFF ditekan.',
    ],
    confirmHint: 'Klik sekali lagi pada Box Saklar Cooling Tower 3D untuk menggerakkan tuas.',
  },
  'cooling-pump-switch': {
    id: 'cooling-pump-switch',
    stepNumber: 7,
    badgeText: 'LANGKAH 7 & 20 • PENDINGIN KOIL',
    title: 'Box Saklar Pompa Sistem Cooling & Manometer Air',
    cara: 'Naikkan tuas Box Saklar Pompa Sistem Cooling ke posisi atas (ON) sambil mengamati jarum Manometer Tekanan Air di samping saklar.',
    ketentuan: [
      'Pastikan jarum manometer air naik stabil di Zona Hijau minimal >= 2,5 Bar (operasional normal 3,2 Bar) dan suhu air < 35°C.',
      'Pastikan indikator WATER pada kabinet tanur menyala hijau sebagai syarat mutlak interlock koil tembaga.',
      'LARANGAN KERAS SHUTDOWN: Pompa ini DILARANG dimatikan pada Langkah 19 dan wajib tetap menyala ± 5 jam pasca-operasi hingga suhu koil < 45°C.',
    ],
    confirmHint: 'Klik sekali lagi pada Box Saklar Pompa Cooling 3D untuk menggerakkan tuas.',
  },
  'hook-pyrometer': {
    id: 'hook-pyrometer',
    stepNumber: 16,
    badgeText: 'LANGKAH 16 • UKUR SUHU LEBUR',
    title: 'Immersion Pyrometer CYY-W330B (Hook 1)',
    cara: 'Ambil tangkai Immersion Pyrometer dari Hook 1, celupkan ujung sensor keramik tegak lurus ke tengah cairan logam bebas terak selama 2-4 detik, lalu gantungkan kembali secara manual ke Hook 1.',
    ketentuan: [
      'Pastikan potensiometer daya telah diturunkan ke Holding Power (~35 kW / 30-40 kW) dan visor polikarbonat tahan panas tertutup penuh.',
      'Celupkan sensor 10-15 cm di tengah kolam cairan tanpa menyentuh dinding krusibel hingga bel BEEP mengunci suhu.',
      'Pastikan pembacaan suhu memenuhi target SPK (±20°C): FC 150 (1390°C), FC 250 (1420°C), FC 300 (1450°C), FCD 450 (1510°C), atau FCD 500 (1520°C), lalu klik Hook 1 untuk menggantungkan alat kembali.',
    ],
    confirmHint: 'Klik sekali lagi pada Hook 1 / Termometer 3D untuk mengambil alat ke tangan.',
  },
  'hook-shovel': {
    id: 'hook-shovel',
    stepNumber: 15,
    badgeText: 'LANGKAH 15 • PENGIKAT TERAK',
    title: 'Sekop Serbuk Koagulan Drosan (Hook 2)',
    cara: 'Ambil Sekop Koagulan dari Hook 2, takar serbuk Drosan dari ember di samping rak, taburkan merata ke permukaan logam cair di krusibel, lalu klik Hook 2 untuk menggantungkan sekop kembali.',
    ketentuan: [
      'Gunakan takaran standar serbuk koagulan (Drosan/Perlite) ~1,0 kg (0,4% dari kapasitas 250 kg) agar oksida terak menggumpal sempurna.',
      'Taburkan secara merata ke mulut krusibel tanpa membenturkan daun sekop ke dinding refraktori panas.',
      'Setelah penaburan selesai, gantungkan kembali sekop secara manual dengan mengklik gantungan Hook 2 sebelum mengambil serokan terak.',
    ],
    confirmHint: 'Klik sekali lagi pada Hook 2 / Sekop Koagulan 3D untuk mengambil sekop ke tangan.',
  },
  'hook-skimmer': {
    id: 'hook-skimmer',
    stepNumber: 15,
    badgeText: 'LANGKAH 15 • DESLAGGING',
    title: 'Tongkat Serokan Terak / Deslagging Skimmer (Hook 3)',
    cara: 'Ambil Serokan Terak dari Hook 3 setelah koagulan ditaburkan, angkat seluruh kerak terak kental dari permukaan krusibel ke dalam Slag Pot, lalu klik Hook 3 untuk menggantungkan serokan kembali.',
    ketentuan: [
      'Pastikan serbuk koagulan telah ditaburkan terlebih dahulu sehingga terak menggumpal menjadi kerak kental yang mudah diangkat.',
      'Keruk seluruh lapisan kerak terak hingga permukaan logam cair 100% bersih berkilau guna mencegah cacat inklusi terak (slag inclusion) pada benda cor.',
      'Gantungkan kembali tongkat serokan secara manual ke Hook 3 agar lantai dek peleburan bebas bahaya tersandung.',
    ],
    confirmHint: 'Klik sekali lagi pada Hook 3 / Serokan Terak 3D untuk mengambil serokan ke tangan.',
  },
  'tilt-pendant-holster': {
    id: 'tilt-pendant-holster',
    stepNumber: 17,
    badgeText: 'LANGKAH 17 • TAPPING HIDROLIK',
    title: 'Remot Gantung Kemiringan Tanur COB-61',
    cara: 'Pastikan konsol hidrolik aktif (START & TILT MODE ON) dan ladel berada di depan moncong tanur, ambil remot COB-61, lalu tahan tombol TUANG (POUR) dan TEGAK (RETURN).',
    ketentuan: [
      'Pastikan daya kabinet berada pada kondisi aman Holding Power (<= 40 kW) dan ladel penuang telah preheated (> 600°C) tepat di bawah cerat tuang [X: 0,0 m, Z: 1,16 m].',
      'Tekan dan tahan tombol panah bawah TUANG (POUR) secara halus hingga ladel terisi minimal >= 60%-100% (reaksi FeSiMg berlangsung di dasar ladel untuk FCD).',
      'Tekan dan tahan tombol panah atas TEGAK (RETURN) hingga bodi tanur kembali berdiri tegak sempurna pada sudut 0°.',
    ],
    confirmHint: 'Klik sekali lagi pada Remot Gantung COB-61 3D untuk memegang remot.',
  },
  'crane-remote-holster': {
    id: 'crane-remote-holster',
    stepNumber: 18,
    badgeText: 'LANGKAH 18 • OVERHEAD CRANE',
    title: 'Remot Radio Overhead Crane Telecrane F24-6D',
    cara: 'Ambil remot radio kuning dari holster tiang, gerakkan derek ladel menggunakan 6 tombol arah ke atas cetakan pasir untuk penuangan kontinu, lalu parkirkan kembali ladel ke Area Standby.',
    ketentuan: [
      'Gunakan tombol Trolley (Kiri/Kanan), Bridge (Maju/Mundur), dan Hoist (Naik/Turun) secara terkendali tanpa mengayunkan ladel berisi logam cair.',
      'Posisikan moncong ladel tepat di atas cawan tuang cetakan pasir [X: 2,2 m, Z: 4,8 m], buka kemudi ladel (>= 26°-90°) untuk menuang kontinu hingga 100%, lalu tegakkan ladel ke 0°.',
      'Wajib mengembalikan posisi derek dan ladel ke titik parkir semula di Area Standby [X: 4,0 m, Z: 0,0 m] sebelum memulai prosedur shutdown mesin.',
    ],
    confirmHint: 'Klik sekali lagi pada Holster Remot Crane 3D untuk memegang remot derek.',
  },
};
