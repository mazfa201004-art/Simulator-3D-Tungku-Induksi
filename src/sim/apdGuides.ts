export type ApdCategory = 'helmet' | 'mask' | 'apron' | 'gloves' | 'boots';

export interface ApdGuideSpec {
  category: ApdCategory;
  orderNumber: string;
  title: string;
  englishSubtitle: string;
  shortLabel: string;
  cara: string;
  ketentuanLead: string;
  ketentuan: string[];
  modalSummary: string;
}

export const APD_GUIDES: Record<ApdCategory, ApdGuideSpec> = {
  helmet: {
    category: 'helmet',
    orderNumber: '01',
    title: 'Helm Keselamatan & Pelindung Wajah Polikarbonat',
    englishSubtitle: 'Safety Helmet & Heat-Resistant Polycarbonate Face Shield',
    shortLabel: 'Helm & Visor Polikarbonat',
    cara: 'Pasang helm tegak lurus di kepala.',
    ketentuanLead: 'Taati ketentuannya harus:',
    ketentuan: [
      'memutar knop pengatur lingkar kepala (ratchet),',
      'mengaitkan tali dagu hingga kencang agar helm tidak terlepas saat menunduk,',
      'menurunkan visor polikarbonat bening tahan panas menutup penuh wajah agar terlindung dari percikan tanpa menghambat visibilitas mobilitas.',
    ],
    modalSummary: 'Melindungi kepala dari benturan serta melindungi wajah dari percikan logam cair dan radiasi panas melalui visor polikarbonat bening tanpa mengganggu visibilitas gerak operator.',
  },
  mask: {
    category: 'mask',
    orderNumber: '02',
    title: 'Masker Respirator Filter Ganda & Kacamata Keselamatan',
    englishSubtitle: 'Half-Face Respirator & Safety Goggles',
    shortLabel: 'Respirator & Goggles',
    cara: 'Posisikan mangkuk respirator menutup hidung dan dagu lalu pasang safety goggles di atas dudukan hidung masker.',
    ketentuanLead: 'Taati ketentuannya harus:',
    ketentuan: [
      'memastikan respirator setengah wajah memakai cartridge filter partikulat dan uap logam guna mencegah hirupan debu silika (SiO₂) serta asap oksida peleburan,',
      'mengencangkan sabuk kepala serta leher hingga kedap di wajah,',
      'melakukan uji kekedapan (fit check) dengan menutup filter sambil bernapas hingga tidak ada kebocoran di pipi,',
      'mengenakan safety goggles anti-kabut hingga menutup rapat seluruh rongga mata.',
    ],
    modalSummary: 'Menyaring debu silika dan asap oksida peleburan dengan filter ganda sekaligus menutup rapat rongga mata menggunakan safety goggles anti-kabut.',
  },
  apron: {
    category: 'apron',
    orderNumber: '03',
    title: 'Pakaian Kerja Tahan Panas & Apron Kulit Aluminized',
    englishSubtitle: 'Flame-Retardant Wearpack & Aluminized Apron',
    shortLabel: 'Wearpack & Apron',
    cara: 'Kenakan wearpack tahan api lalu lapisi dengan apron atau jaket aluminized pada bagian depan tubuh.',
    ketentuanLead: 'Taati ketentuannya harus:',
    ketentuan: [
      'memastikan wearpack berbahan katun tahan api (flame-retardant, bukan serat sintetis) lengan panjang tanpa kantong terbuka dan bebas noda oli,',
      'menarik resleting penuh hingga pangkal leher serta membiarkan ujung lengan baju dan ujung bawah celana menjuntai di luar leher sepatu boot,',
      'mengenakan apron aluminized kering menutup dada hingga bawah lutut untuk memantulkan > 90% radiasi panas tungku,',
      'mengunci gesper pinggang apron secara rapat.',
    ],
    modalSummary: 'Melindungi tubuh dengan wearpack katun tahan api dan apron aluminized pemantul > 90% radiasi panas tungku.',
  },
  gloves: {
    category: 'gloves',
    orderNumber: '04',
    title: 'Sarung Tangan Kerja Tahan Panas Tinggi',
    englishSubtitle: 'Heat Resistant Foundry Gloves',
    shortLabel: 'Sarung Tangan Foundry',
    cara: 'Masukkan kedua tangan ke dalam sarung tangan kulit tahan panas dan tarik mansetnya menutupi ujung lengan wearpack.',
    ketentuanLead: 'Taati ketentuannya harus:',
    ketentuan: [
      'memastikan sarung tangan berbahan kulit tebal tahan panas atau komposit Kevlar/aluminized bermanset panjang (gauntlet 15-20 cm) yang utuh tanpa sobekan,',
      'memeriksa bagian dalam sarung tangan harus 100% kering agar tidak memicu hantaran panas uap (steam burn) saat memegang alat kerja panas,',
      'memastikan kelima jari menapak pas di dalam sarung tangan agar genggaman alat kerja tidak selip.',
    ],
    modalSummary: 'Melindungi tangan dan pergelangan dari panas tinggi serta alat kerja dengan sarung tangan kulit/Kevlar bermanset panjang 15-20 cm.',
  },
  boots: {
    category: 'boots',
    orderNumber: '05',
    title: 'Sepatu Boot Keselamatan Pengecoran & Pelindung Betis',
    englishSubtitle: 'Foundry Safety Boots & Leather Spats',
    shortLabel: 'Boot Foundry & Spats',
    cara: 'Kenakan sepatu boot pengecoran bersama kaus kaki katun tebal lalu pasangkan pelindung betis (spats) melingkari betis.',
    ketentuanLead: 'Taati ketentuannya harus:',
    ketentuan: [
      'memakai sepatu bertipe slip-on foundry boots tanpa tali terbuka dengan pelindung jari baja (steel toe 200 J) serta sol karet nitril anti-slip tahan panas kontak > 300°C dan berisolasi listrik,',
      'memasang leather/aluminized spats hingga menutupi punggung atas sepatu dengan pengunci velcro di sisi luar,',
      'menurunkan ujung celana wearpack menutupi bagian atas spats dan sepatu agar percikan logam cair langsung meluncur ke lantai.',
    ],
    modalSummary: 'Melindungi kaki dan betis dengan foundry boots slip-on berujung baja 200 J, sol tahan panas > 300°C, serta pelindung betis spats.',
  },
};

export const APD_GUIDE_LIST: ApdGuideSpec[] = [
  APD_GUIDES.helmet,
  APD_GUIDES.mask,
  APD_GUIDES.apron,
  APD_GUIDES.gloves,
  APD_GUIDES.boots,
];
