import img01Botol from '../assets/images/sambal_cumi_01_botol_1798040298262.jpg';
import img02NasiLauk from '../assets/images/sambal_cumi_02_nasi_lauk_1798040298281.jpg';
import img03Closeup from '../assets/images/sambal_cumi_03_closeup_cumi_1798040301299.jpg';
import img04MejaMakan from '../assets/images/sambal_cumi_04_meja_makan_1798040301188.jpg';
import img05Kemasan from '../assets/images/sambal_cumi_05_kemasan_kirim_1798040301337.jpg';
import type {
  MarketingIdeaItem,
  MarketingPhotoAsset,
  MarketingPhotoIdea,
  MarketingProductData,
  MarketingVideoClipPlan,
  MarketingVideoClipState,
} from '../types/marketing';

export const INITIAL_MARKETING_PRODUCT: MarketingProductData = {
  brandName: 'Dapur Sambal Nusantara',
  productName: 'Sambal Cumi Asin',
  packaging: 'Botol Kaca 200gr (tutup besi hitam)',
  priceRupiah: 38000,
  weightLabel: '200gr',
  targetAudience: 'Ibu rumah tangga, pekerja kantoran & anak kos yang butuh lauk praktis pedas gurih',
  mainBenefit: 'Cumi asin utuh empuk tidak alot, tinggal tuang ke nasi hangat tanpa repot ngulek',
  usp: 'Cabai rawit segar + cumi asin pilihan, dimasak harian tanpa pengawet, botol kaca segel aman',
  ctaLink: 'Pesan lewat DM Instagram / WhatsApp di bio @dapursambalnusantara',
  toneLocked: true,
  toneRules: [
    'Aturan 1 — Caption maks. 2 paragraf pendek agar enak dibaca di layar HP tanpa perlu scroll jauh.',
    'Aturan 2 — Alur wajib: 1 keluhan nyata pembeli → solusi jujur → hasil nyata (kalimat pembuka jujur, anti-brosur).',
    'Aturan 3 — Jaga citra baik tim & hindari kata "DM" atau "komen" pada naskah suara video (spokenHint).',
    'Selalu sebut fakta produk nyata (botol kaca 200gr, cumi asin utuh, Rp 38.000) tanpa klaim berlebihan.',
  ],
};

export const INITIAL_PAIN_POINTS: string[] = [
  'Beli sambal cumi di luar sering isinya cuma minyak dan cabai, cuminya nyaris tidak kelihatan.',
  'Cumi asinnya alot kayak karet dan bau amis karena proses masaknya kurang bersih.',
  'Pulang kerja sudah capek, malas ngulek sambal dari nol tapi tetap ingin makan nasi hangat yang nikmat.',
  'Takut botol kaca pecah atau minyak sambal bocor merembes saat pengiriman paket ke luar kota.',
  'Rasa sambal terlalu asin atau pahit bawang gosong sehingga tidak cocok dimakan bersama lauk harian.',
];

export const INITIAL_CONTENT_IDEAS: MarketingIdeaItem[] = [
  {
    id: 'idea-01',
    title: 'Nasi Hangat + Telur Dadar Langsung Naik Kelas',
    angle: 'Solusi Praktis',
    hook: 'Cuma punya telur dadar di rumah? Tambah satu sendok sambal cumi ini langsung berasa makan di rumah makan.',
    painPointRef: 'Pulang kerja capek malas ngulek',
    caption:
      'Kadang pulang kerja sudah terlalu lelah buat masak lauk macam-macam, akhirnya cuma goreng telur dadar. Begitu ditambah satu sendok Sambal Cumi Asin Dapur Sambal Nusantara ke atas nasi hangat, aromanya langsung bikin selera makan balik lagi.\n\nCumi asinnya empuk dan potongannya utuh di dalam botol kaca 200gr, bukan sekadar remahan. Cukup Rp 38.000 untuk stok lauk praktis beberapa hari ke depan — yuk simpan satu botol di rumah.',
    hashtags: '#DapurSambalNusantara #SambalCumiAsin #LaukPraktis #NasiHangat #SambalRumahan',
  },
  {
    id: 'idea-02',
    title: 'Buka Segel Botol: Isi Cuminya Bukan Kaleng-Kaleng',
    angle: 'Bukti Visual',
    hook: 'Pernah kecewa beli sambal cumi yang isinya 80% minyak? Kita buka langsung isi botol kaca 200gr-nya.',
    painPointRef: 'Isi sambal cuma minyak',
    caption:
      'Banyak pembeli cerita kapok beli sambal botol karena yang kelihatan cuma minyak merah di atas. Di Dapur Sambal Nusantara, setiap sendokan langsung mengangkat potongan cumi asin utuh yang empuk dan terbalut cabai rawit segar.\n\nSatu botol kaca 200gr pas buat teman makan siang maupun malam sekeluarga dengan harga Rp 38.000. Boleh langsung chat DM kalau mau ikut pengiriman batch hari ini.',
    hashtags: '#SambalCumiUtuh #SambalBotolKaca #KulinerNusantara #PecintaPedas',
  },
  {
    id: 'idea-03',
    title: 'Kenapa Cumi Asin Kami Empuk & Tidak Amis',
    angle: 'Edukasi Proses',
    hook: 'Rahasia sambal cumi enak bukan cuma di cabainya, tapi di cara mencuci dan merendam cumi sebelum ditumis.',
    painPointRef: 'Cumi alot dan amis',
    caption:
      'Supaya cumi asin tidak alot dan bebas bau amis, kami bersihkan dan rendam air hangat bertahap sebelum dimasak pelan bersama bawang merah, bawang putih, dan cabai segar. Hasilnya gurih pas, pedas nendang, dan teksturnya tetap lembut dikunyah.\n\nStok harian dibuat terbatas supaya selalu segar di botol kaca 200gr Rp 38.000. Yuk amankan porsi makan malammu lewat DM atau WA di bio.',
    hashtags: '#ProsesDapur #SambalFresh #SambalCumiEmpuk #DapurSambalNusantara',
  },
  {
    id: 'idea-04',
    title: 'Tes Kemasan Aman Kirim Luar Kota',
    angle: 'Kepercayaan Pembeli',
    hook: 'Mau pesan botol kaca tapi khawatir pecah atau minyak rembes di jalan? Ini cara kami mengemasnya.',
    painPointRef: 'Takut botol pecah & bocor',
    caption:
      'Kami tahu rasa was-was saat belanja sambal botol kaca secara online. Karena itu setiap pesanan Dapur Sambal Nusantara dibungkus sekat kardus tebal di dalam boks kraft rapi dengan tutup segel rapat agar minyak tidak merembes.\n\nMau ambil 1 botol (Rp 38.000) atau paket 2 botol buat stok dapur dan oleh-oleh, semuanya dikirim aman. Langsung tanya ongkir ke kotamu lewat DM ya.',
    hashtags: '#PackingAman #SambalKirimLuarKota #UMKMIndonesia #SambalCumiAsin',
  },
  {
    id: 'idea-05',
    title: 'Menu Tanggal Tua yang Tetap Bikin Nambah',
    angle: 'Relatable',
    hook: 'Nasi putih, tempe goreng, dan timun saja cukup asal ada satu teman wajib di tengah meja.',
    painPointRef: 'Malas ngulek & butuh lauk hemat',
    caption:
      'Di akhir bulan atau saat sedang sibuk, menu sederhana seperti tempe goreng dan nasi hangat tetap bisa jadi favorit keluarga. Cukup taruh Sambal Cumi Asin Dapur Sambal Nusantara di tengah meja, semua langsung lahap tanpa perlu lauk mahal.\n\nHarganya ramah, Rp 38.000 untuk satu botol kaca 200gr yang awet dipakai berkali-kali. Yuk checkout sebelum batch sore habis.',
    hashtags: '#MenuRumahan #TemanNasi #SambalCumi #HematPraktis',
  },
  {
    id: 'idea-06',
    title: 'Perbandingan Tekstur: Asin Pas, Tidak Pahit Gosong',
    angle: 'Kualitas Rasa',
    hook: 'Sambal cumi yang enak itu gurihnya pas dan bawangnya harum, bukan asin nyelekit di tenggorokan.',
    painPointRef: 'Terlalu asin atau pahit',
    caption:
      'Kunci sambal cumi yang nyaman dimakan setiap hari ada pada keseimbangan rasa asin cumi, manis alami bawang merah, dan pedas cabai rawit. Kami menumis dengan api kecil agar bumbu matang merata tanpa rasa pahit gosong.\n\nSiap dipasangkan dengan ayam goreng, telur, maupun tumis sayur — Rp 38.000 per botol kaca 200gr. Pesan sekarang lewat link di bio.',
    hashtags: '#SambalEnak #SambalRumahan #ResepNusantara #DapurSambalNusantara',
  },
  {
    id: 'idea-07',
    title: 'Ide Bekal Kantor 5 Menit Jadi',
    angle: 'Tips Harian',
    hook: 'Bangun kesiangan tetap sempat bawa bekal enak ke kantor? Cukup nasi hangat dan satu sendok sambal cumi.',
    painPointRef: 'Tidak sempat masak pagi',
    caption:
      'Buat kamu yang sering buru-buru di pagi hari, simpan satu botol Sambal Cumi Asin 200gr di dapur. Pagi tinggal masukkan nasi hangat, telur ceplok atau ayam goreng, lalu beri sambal cumi di sampingnya — bekal kantor siap dalam 5 menit.\n\nPraktis banget cuma Rp 38.000 per botol kaca higienis. Yuk siapkan stok buat minggu depan.',
    hashtags: '#BekalKantor #Menu5Menit #SambalCumiAsin #AnakKosFriendly',
  },
  {
    id: 'idea-08',
    title: 'Kenapa Kami Memilih Botol Kaca, Bukan Plastik',
    angle: 'Nilai Produk',
    hook: 'Minyak sambal panas lebih aman dan harum saat disimpan di botol kaca daripada wadah plastik tipis.',
    painPointRef: 'Kualitas & kebersihan produk',
    caption:
      'Sambal yang berminyak dan berbumbu kuat cenderung mudah menyerap bau jika disimpan dalam wadah plastik biasa. Karena itu Dapur Sambal Nusantara memakai botol kaca 200gr bertutup rapat agar aroma cabai dan cumi tetap segar sampai sendok terakhir.\n\nHarga tetap bersahabat Rp 38.000/botol dengan pengemasan boks kraft aman. Yuk coba bedanya sendiri di rumah.',
    hashtags: '#BotolKacaHigienis #DapurSambalNusantara #SambalCumiAsin',
  },
  {
    id: 'idea-09',
    title: 'Momen Makan Bareng Keluarga di Akhir Pekan',
    angle: 'Cerita Hangat',
    hook: 'Obrolan meja makan paling hangat biasanya muncul saat semua lahap makan nasi yang sama.',
    painPointRef: 'Butuh menu favorit sekeluarga',
    caption:
      'Akhir pekan tidak selalu harus makan di luar. Cukup masak nasi pulen, goreng ayam dan tempe, lalu buka satu botol Sambal Cumi Asin Dapur Sambal Nusantara di tengah meja — aroma gurih pedasnya langsung bikin semua berkumpul.\n\nBisa pesan paket 2 botol (Rp 76.000) biar stok rumah dan rumah orang tua sama-sama kebagian. Chat DM untuk pesan hari ini.',
    hashtags: '#MakanBersama #MenuKeluarga #SambalCumi #DapurSambalNusantara',
  },
  {
    id: 'idea-10',
    title: 'Tips Menyimpan Sambal Biar Tahan Lama',
    angle: 'Edukasi Pembeli',
    hook: 'Tiga kebiasaan sederhana ini bikin sambal botol kacamu tetap segar tanpa cepat basi.',
    painPointRef: 'Khawatir cepat basi tanpa pengawet',
    caption:
      'Karena dibuat tanpa pengawet, selalu gunakan sendok bersih dan kering saat mengambil sambal, tutup rapat setelah dipakai, lalu simpan di kulkas bila sudah dibuka. Saat mau disajikan bersama nasi hangat, aromanya langsung bangkit lagi.\n\nSatu botol kaca 200gr Rp 38.000 pas banget buat stok 1–2 minggu di rumah. Yuk amankan stokmu sekarang.',
    hashtags: '#TipsDapur #SambalTanpaPengawet #SambalCumiAsin',
  },
  {
    id: 'idea-11',
    title: 'Stok Wajib Anak Kos Saat Hujan Malam',
    angle: 'Relatable',
    hook: 'Lagi hujan malam-malam, mager keluar cari makan? Nasi rice cooker + sambal cumi penyelamat utama.',
    painPointRef: 'Butuh makanan cepat saat malam',
    caption:
      'Rasanya paling pas saat hujan turun dan perut lapar tapi malas pesan ojek online yang lama. Tinggal ambil nasi hangat dari rice cooker, tambah mie atau telur, lalu beri sesendok Sambal Cumi Asin — langsung hangat dan kenyang.\n\nHemat banget, Rp 38.000 per botol kaca 200gr yang padat cumi asin. DM kami buat pemesanan cepat hari ini.',
    hashtags: '#MenuAnakKos #LaukMalam #SambalCumi #DapurSambalNusantara',
  },
  {
    id: 'idea-12',
    title: 'Kado & Oleh-Oleh Praktis yang Pasti Terpakai',
    angle: 'Hampers / Gift',
    hook: 'Bingung bawa apa saat main ke rumah saudara atau teman? Dua botol sambal cumi dalam boks kraft selalu disukai.',
    painPointRef: 'Cari oleh-oleh yang pasti dimakan',
    caption:
      'Oleh-oleh makanan rumahan yang langsung bisa dimakan bersama nasi selalu jadi favorit semua usia. Kemasan boks kraft isi dua botol kaca Sambal Cumi Asin tampil rapi, aman dibawa perjalanan, dan lengkap dengan kartu ucapan sederhana.\n\nCukup Rp 38.000/botol, sudah bisa kirim ke alamat keluarga langsung dari dapur kami. Tanya via WA di bio ya.',
    hashtags: '#OlehOlehNusantara #HampersMakanan #SambalBotol #DapurSambalNusantara',
  },
  {
    id: 'idea-13',
    title: 'Jawaban Buat yang Tanya: Pedasnya Sebatas Apa?',
    angle: 'FAQ Pembeli',
    hook: 'Pedasnya bikin sakit perut atau tetap nikmat dinikmati? Ini gambaran jujur level pedas kami.',
    painPointRef: 'Takut terlalu pedas / tidak cocok',
    caption:
      'Level pedas Sambal Cumi Asin Dapur Sambal Nusantara berada di pedas sedang-nendang — cukup bikin keringat tipis dan nagih nambah nasi, tanpa menutupi rasa gurih cumi asinnya. Aman buat pencinta pedas harian maupun pemula yang suka sambal berkarakter.\n\nPenasaran? Yuk coba satu botol kaca 200gr Rp 38.000 untuk makan siang besok.',
    hashtags: '#LevelPedas #SambalCumiAsin #SambalNusantara',
  },
  {
    id: 'idea-14',
    title: 'Bisa Jadi Bumbu Nasi Goreng Kilat!',
    angle: 'Kreasi Menu',
    hook: 'Selain teman makan nasi putih, satu sendok sambal cumi ini juga ampuh jadi bumbu nasi goreng 3 menit.',
    painPointRef: 'Bosan cara makan yang itu-itu saja',
    caption:
      'Punya nasi dingin sisa semalam? Tumis langsung bersama dua sendok Sambal Cumi Asin Dapur Sambal Nusantara, tambah sedikit kecap manis dan telur orak-arik — nasi goreng cumi harum langsung jadi tanpa perlu ngulek bumbu.\n\nMultifungsi banget untuk satu botol kaca 200gr Rp 38.000. Simpan video atau postingan ini buat ide masak besok ya.',
    hashtags: '#NasiGorengCumi #KreasiSambal #MasakKilat #DapurSambalNusantara',
  },
  {
    id: 'idea-15',
    title: 'Batch Sore Hari Ini Tinggal Beberapa Botol',
    angle: 'Ajakan Pesan',
    hook: 'Kami sengaja masak jumlah terbatas tiap hari supaya setiap botol sampai dalam keadaan segar dan harum.',
    painPointRef: 'Ingin produk segar baru dimasak',
    caption:
      'Supaya rasa dan aroma cabai rawitnya tetap segar, Dapur Sambal Nusantara memasak batch kecil setiap hari langsung dikemas ke botol kaca 200gr bersegel. Harga tetap Rp 38.000/botol dengan pengemasan kardus pelindung.\n\nKalau stok sambal di rumah sudah menipis, boleh balas DM atau klik WA di bio sebelum pengiriman hari ini ditutup.',
    hashtags: '#FreshBatch #SambalCumiAsin #DapurSambalNusantara #PesanSekarang',
  },
];

export const INITIAL_PHOTO_IDEAS: MarketingPhotoIdea[] = [
  {
    id: 'photo-idea-1',
    title: 'Hero Botol Utama di Meja Kayu Jati',
    angle: 'Sejajar mata (eye-level), fokus botol kaca 200gr di tengah',
    props: 'Cabai rawit merah segar, sendok kayu kecil, latar dapur kayu hangat',
    lighting: 'Cahaya jendela pagi lembut dari samping (soft diffused morning light)',
    prompt:
      'Foto produk makanan komersial satu botol kaca bening 200gr tutup besi hitam berisi Sambal Cumi Asin merah mengilap berlabel krem "Dapur Sambal Nusantara — Sambal Cumi Asin 200gr", di atas meja kayu jati hangat dengan cahaya jendela pagi lembut dari samping, beberapa cabai rawit segar dan sendok kayu kecil di sampingnya, bayangan natural, fotografi UMKM kuliner Indonesia autentik, fokus tajam.',
  },
  {
    id: 'photo-idea-2',
    title: 'Sajian Nasi Hangat + Lauk Harian',
    angle: 'Sudut 45 derajat memperlihatkan piring nasi dan botol secara wajar',
    props: 'Nasi putih hangat mengepul, telur dadar krispi, ayam goreng, segelas air dingin',
    lighting: 'Sinar matahari pagi natural ruang makan rumah Indonesia',
    prompt:
      'Foto kuliner Indonesia di meja kayu jati hangat: sepiring nasi putih hangat mengepul dengan telur dadar dan ayam goreng, satu sendok besar Sambal Cumi Asin merah berisi potongan cumi utuh di samping nasi, berdampingan dengan botol kaca 200gr tutup hitam berlabel "Dapur Sambal Nusantara", pencahayaan jendela pagi lembut alami, suasana makan siang rumahan yang wajar dan menggugah selera.',
  },
  {
    id: 'photo-idea-3',
    title: 'Close-Up Sendok Cumi Utuh & Kemasan Aman',
    angle: 'Close-up makro tepat di atas mulut botol kaca terbuka',
    props: 'Sendok keramik putih mengangkat cumi utuh + minyak cabai merah mengilap',
    lighting: 'Cahaya samping pagi agar tekstur cabai, bawang & cumi berkilau alami',
    prompt:
      'Foto makro close-up sendok keramik putih mengangkat potongan cumi asin utuh empuk berbalut sambal merah mengilap dan irisan cabai bawang di atas botol kaca 200gr terbuka berlabel "Dapur Sambal Nusantara", meja kayu jati hangat, cahaya jendela pagi lembut dari samping, tekstur cabai dan cumi sangat jelas dan realistis.',
  },
];

export const INITIAL_VIDEO_CLIPS_PLAN: MarketingVideoClipPlan[] = [
  {
    clipNumber: 1,
    timeRange: '00–10 detik',
    title: 'Klip 1: Nasi Hangat, Lauk & Tuang Sambal',
    action:
      'Tangan membuka tutup hitam botol kaca 200gr Dapur Sambal Nusantara di meja makan kayu, lalu menyendok Sambal Cumi Asin merah berisi cumi utuh ke atas piring nasi putih hangat mengepul bersama telur dadar dan ayam goreng.',
    camera: 'Vertikal 9:16, gerak kamera pelan maju (dolly-in) dari botol menuju piring nasi hangat.',
    spokenHint: 'Capek pulang kerja? Cuma nasi hangat plus satu sendok sambal cumi ini langsung berasa makan mewah.',
    prompt:
      'Vertical 9:16 realistic Indonesian home dining video (10 seconds): Warm teak wood table with morning window light. A hand opens the matte black lid of a clear 200gr glass jar labeled "Dapur Sambal Nusantara — Sambal Cumi Asin" and scoops glossy red chili paste with visible whole salted squid pieces onto a white ceramic plate of steaming warm white rice, crispy omelet (telur dadar), and golden fried chicken. Gentle slow dolly-in camera movement, natural steam rising, authentic appetizing food commercial style, no text overlays.',
  },
  {
    clipNumber: 2,
    timeRange: '10–20 detik',
    title: 'Klip 2: Suapan Nikmat & Tutup Ajakan Pesan',
    action:
      'Sendok mengangkat suapan nasi hangat berbalut potongan cumi asin utuh yang mengilap, lalu kamera bergeser halus ke botol kaca 200gr utuh di samping piring sebagai penutup ajakan pesan.',
    camera: 'Vertikal 9:16, close-up suapan tekstur cumi lalu pan pelan kembali ke botol kaca 200gr.',
    spokenHint: 'Cuminya utuh empuk, tidak alot, botol kaca 200gr cuma Rp 38.000. Yuk pesan sekarang lewat bio!',
    prompt:
      'Vertical 9:16 realistic Indonesian food commercial video (10 seconds): Matching warm teak wood dining table and soft morning window light. Close-up of a spoon lifting a bite of steaming warm white rice topped with tender whole salted squid pieces glistening in glossy red sambal oil, then a gentle smooth pan to the clear 200gr glass jar labeled "Dapur Sambal Nusantara" sitting beside the plate. Crisp natural food textures, warm inviting home mood, no text overlays.',
  },
];

export const INITIAL_PHOTO_ASSETS: MarketingPhotoAsset[] = [
  {
    id: 'asset-01',
    slot: 1,
    label: '01. Botol Utama 200gr',
    angleLabel: 'Foto utama · Eye-level meja kayu',
    prompt: INITIAL_PHOTO_IDEAS[0].prompt,
    imageUrl: img01Botol,
    source: 'studio_seed',
    aspectRatio: '4:3',
    selectedForTelegram: true,
    updatedAt: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'asset-02',
    slot: 2,
    label: '02. Nasi Hangat + Lauk',
    angleLabel: 'Sajian harian · Telur dadar & ayam',
    prompt: INITIAL_PHOTO_IDEAS[1].prompt,
    imageUrl: img02NasiLauk,
    source: 'studio_seed',
    aspectRatio: '4:3',
    selectedForTelegram: false,
    updatedAt: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'asset-03',
    slot: 3,
    label: '03. Close-Up Cumi Utuh',
    angleLabel: 'Bukti isi padat · Makro sendok',
    prompt: INITIAL_PHOTO_IDEAS[2].prompt,
    imageUrl: img03Closeup,
    source: 'studio_seed',
    aspectRatio: '4:3',
    selectedForTelegram: false,
    updatedAt: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'asset-04',
    slot: 4,
    label: '04. Meja Makan Keluarga',
    angleLabel: 'Suasana hangat · Tempe & timun',
    prompt:
      'Editorial foto meja makan kayu jati hangat Indonesia dengan dua piring nasi putih, tempe goreng, timun segar, ayam goreng, dan botol kaca terbuka 200gr Sambal Cumi Asin Dapur Sambal Nusantara di tengah meja, pencahayaan pagi alami lembut.',
    imageUrl: img04MejaMakan,
    source: 'studio_seed',
    aspectRatio: '4:3',
    selectedForTelegram: false,
    updatedAt: '2026-12-23T08:00:00.000Z',
  },
  {
    id: 'asset-05',
    slot: 5,
    label: '05. Kemasan Siap Kirim',
    angleLabel: 'Boks kraft aman · 2 botol kaca',
    prompt:
      'Foto produk kemasan rapi dua botol kaca 200gr Sambal Cumi Asin Dapur Sambal Nusantara tersusun di dalam boks kardus kraft cokelat pelindung siap kirim, meja kayu jati hangat, pencahayaan jendela pagi lembut alami.',
    imageUrl: img05Kemasan,
    source: 'studio_seed',
    aspectRatio: '4:3',
    selectedForTelegram: false,
    updatedAt: '2026-12-23T08:00:00.000Z',
  },
];

export const INITIAL_VIDEO_CLIP_STATES: [MarketingVideoClipState, MarketingVideoClipState] = [
  {
    clipNumber: 1,
    status: 'empty',
    videoUrl: null,
    filename: null,
    source: null,
    jobId: null,
    progressText: null,
    error: null,
    prompt: INITIAL_VIDEO_CLIPS_PLAN[0].prompt,
    refImageSlot: 2,
    updatedAt: null,
  },
  {
    clipNumber: 2,
    status: 'empty',
    videoUrl: null,
    filename: null,
    source: null,
    jobId: null,
    progressText: null,
    error: null,
    prompt: INITIAL_VIDEO_CLIPS_PLAN[1].prompt,
    refImageSlot: 3,
    updatedAt: null,
  },
];
