// Bank Soal Sumatif Akhir Semester (SAS) Bahasa Lampung Kelas 7
// Materi: Bab 1 Bebalahan (1-25) & Bab 2 Warahan Olah Kata: Teteduhan dan TTS (26-50)
// Nilai: 2 poin per jawaban benar (Skor Maksimal 100)

window.EXAM_METADATA = {
  title: "Sumatif Akhir Semester (SAS)",
  subject: "Bahasa Lampung",
  grade: "Kelas 7 SMP/MTs",
  academicYear: "2026/2027",
  totalQuestions: 50,
  durationMinutes: 90,
  defaultAccessCode: "SASLAMPUNG7",
  maxViolations: 3,
  // Opsional: tempelkan URL Web App Google Apps Script (/exec) di sini jika ujian diakses dari banyak perangkat/GitHub Pages
  spreadsheetWebhookUrl: "https://script.google.com/macros/s/AKfycbxq9ZqqpW9A6xwsRVtn3IPJwV5iXpGMeHkO-L87ikAVnxJ8uZz4TfzyKecdaKUmv50L/exec"
};

window.EXAM_PASSAGES = {
  bebalahan_11_14: {
    title: "Bacalah bebalahan berikut untuk menjawab soal nomor 11–14!",
    lines: [
      { speaker: "Dika", text: "Tabik pun, Rini. Api kabar?" },
      { speaker: "Rini", text: "Kabar bettik, Dika. Niku haga mit dipa?" },
      { speaker: "Dika", text: "Nyak haga mit sekulah. Niku?" },
      { speaker: "Rini", text: "Nyak haga mulang." }
    ]
  }
};

window.EXAM_QUESTIONS = [
  {
    id: 1,
    bab: "Bab 1 – Bebalahan",
    question: "Bebalahan dalam bahasa Lampung memiliki arti ....",
    options: { A: "pidato", B: "percakapan", C: "dongeng", D: "pantun" },
    answer: "B",
    explanation: "Bebalahan berarti percakapan, yaitu kegiatan berbicara antara dua orang atau lebih."
  },
  {
    id: 2,
    bab: "Bab 1 – Bebalahan",
    question: "Bebalahan dapat berlangsung apabila ada ....",
    options: {
      A: "satu orang yang berbicara sendiri",
      B: "satu orang yang sedang membaca buku",
      C: "dua orang atau lebih yang saling berbicara",
      D: "satu orang dan satu benda"
    },
    answer: "C",
    explanation: "Percakapan memerlukan paling sedikit dua orang yang saling bergantian berbicara dan menyimak."
  },
  {
    id: 3,
    bab: "Bab 1 – Bebalahan",
    question: "Berikut ini yang bukan unsur bebalahan adalah ....",
    options: { A: "penutur", B: "lawan tutur", C: "topik pembicaraan", D: "daftar hadir kelas" },
    answer: "D",
    explanation: "Unsur bebalahan adalah penutur, lawan tutur, dan topik atau isi pembicaraan. Daftar hadir kelas tidak berkaitan dengan unsur percakapan."
  },
  {
    id: 4,
    bab: "Bab 1 – Bebalahan",
    question: "Ungkapan “Tabik pun” digunakan untuk ....",
    options: {
      A: "menyapa atau memberi salam dengan hormat",
      B: "menolak ajakan teman",
      C: "menanyakan harga barang",
      D: "menyatakan rasa marah"
    },
    answer: "A",
    explanation: "“Tabik pun” adalah ungkapan salam penghormatan khas Lampung yang dipakai untuk menyapa atau membuka pembicaraan secara sopan."
  },
  {
    id: 5,
    bab: "Bab 1 – Bebalahan",
    question: "Arti kalimat “Api kabar?” adalah ....",
    options: { A: "Siapa namamu?", B: "Apa kabar?", C: "Kamu mau ke mana?", D: "Kamu kelas berapa?" },
    answer: "B",
    explanation: "Api = apa, kabar = kabar. Jadi “Api kabar?” berarti “Apa kabar?”."
  },
  {
    id: 6,
    bab: "Bab 1 – Bebalahan",
    question: "Kata ganti orang pertama tunggal (aku/saya) dalam bahasa Lampung adalah ....",
    options: { A: "niku", B: "iya", C: "nyak", D: "api" },
    answer: "C",
    explanation: "Nyak = aku/saya. Niku = kamu, iya = dia, api = apa."
  },
  {
    id: 7,
    bab: "Bab 1 – Bebalahan",
    question: "Kata “niku” memiliki arti ....",
    options: { A: "kamu", B: "aku", C: "dia", D: "apa" },
    answer: "A",
    explanation: "Niku (juga ditulis nikeu) berarti kamu, yaitu kata ganti orang kedua."
  },
  {
    id: 8,
    bab: "Bab 1 – Bebalahan",
    question: "Dalam bahasa Lampung, kata ganti “dia” adalah ....",
    options: { A: "nyak", B: "niku", C: "api", D: "iya" },
    answer: "D",
    explanation: "Iya = dia (kata ganti orang ketiga). Nyak = aku, niku = kamu, api = apa."
  },
  {
    id: 9,
    bab: "Bab 1 – Bebalahan",
    question: "“Sapa gelakhmu?” berarti ....",
    options: { A: "Kamu mau ke mana?", B: "Siapa namamu?", C: "Apa kabarmu?", D: "Kamu kelas berapa?" },
    answer: "B",
    explanation: "Sapa = siapa, gelakh = nama, dan akhiran -mu = milikmu. Jadi “Sapa gelakhmu?” berarti “Siapa namamu?”."
  },
  {
    id: 10,
    bab: "Bab 1 – Bebalahan",
    question: "Jawaban yang tepat untuk pertanyaan “Sapa gelakhmu?” adalah ....",
    options: {
      A: "Nyak haga mulang.",
      B: "Kabar bettik.",
      C: "Gelakhku Rini.",
      D: "Nyak bettoh."
    },
    answer: "C",
    explanation: "Pertanyaan tersebut menanyakan nama, sehingga dijawab dengan menyebut nama: “Gelakhku Rini” (namaku Rini)."
  },
  {
    id: 11,
    bab: "Bab 1 – Bebalahan",
    passageId: "bebalahan_11_14",
    question: "Berdasarkan bebalahan di atas, “Kabar bettik” berarti ....",
    options: { A: "kabar baik", B: "kabar buruk", C: "sedang sakit", D: "sedang lapar" },
    answer: "A",
    explanation: "Bettik = baik. “Kabar bettik” berarti “kabar baik”, jawaban Rini atas sapaan Dika."
  },
  {
    id: 12,
    bab: "Bab 1 – Bebalahan",
    passageId: "bebalahan_11_14",
    question: "Pertanyaan “Niku haga mit dipa?” menanyakan ....",
    options: {
      A: "nama lawan bicara",
      B: "kabar lawan bicara",
      C: "kelas lawan bicara",
      D: "tempat yang akan dituju"
    },
    answer: "D",
    explanation: "Niku = kamu, haga = mau, mit = ke, dipa = mana. Artinya “Kamu mau ke mana?”, yaitu menanyakan tempat tujuan."
  },
  {
    id: 13,
    bab: "Bab 1 – Bebalahan",
    passageId: "bebalahan_11_14",
    question: "Berdasarkan bebalahan di atas, Dika akan pergi ....",
    options: { A: "ke rumah", B: "ke sekolah", C: "ke pasar", D: "ke kebun" },
    answer: "B",
    explanation: "Dika menjawab “Nyak haga mit sekulah”, artinya “Aku mau ke sekolah”."
  },
  {
    id: 14,
    bab: "Bab 1 – Bebalahan",
    passageId: "bebalahan_11_14",
    question: "Berdasarkan bebalahan di atas, Rini hendak ....",
    options: { A: "belajar", B: "makan", C: "pulang", D: "tidur" },
    answer: "C",
    explanation: "Rini berkata “Nyak haga mulang”. Mulang = pulang, sehingga artinya “Aku mau pulang”."
  },
  {
    id: 15,
    bab: "Bab 1 – Bebalahan",
    question: "“Niku kelas pigha?” berarti ....",
    options: {
      A: "Kamu kelas berapa?",
      B: "Kamu tinggal di mana?",
      C: "Siapa namamu?",
      D: "Kamu mau ke mana?"
    },
    answer: "A",
    explanation: "Niku = kamu, kelas = kelas, pigha = berapa. Jadi artinya “Kamu kelas berapa?”."
  },
  {
    id: 16,
    bab: "Bab 1 – Bebalahan",
    question: "Pasangan kata tanya dan artinya yang benar adalah ....",
    options: { A: "api – siapa", B: "sapa – apa", C: "pigha – berapa", D: "dipa – kapan" },
    answer: "C",
    explanation: "Pasangan yang benar: api = apa, sapa = siapa, pigha = berapa, dipa = mana. Jadi hanya “pigha – berapa” yang tepat."
  },
  {
    id: 17,
    bab: "Bab 1 – Bebalahan",
    question: "Kata “haga” pada kalimat “Nyak haga belajakh” berarti ....",
    options: { A: "sudah", B: "belum", C: "jangan", D: "mau" },
    answer: "D",
    explanation: "Haga = mau. Belajakh = belajar. Kalimat itu berarti “Aku mau belajar”."
  },
  {
    id: 18,
    bab: "Bab 1 – Bebalahan",
    question: "Kata “makung” pada kalimat “Nyak makung belajakh” berarti ....",
    options: { A: "sudah", B: "belum", C: "mau", D: "bisa" },
    answer: "B",
    explanation: "Makung = belum, lawan dari khadu (sudah). Kalimat itu berarti “Aku belum belajar”."
  },
  {
    id: 19,
    bab: "Bab 1 – Bebalahan",
    question: "Ketika perutmu kosong dan ingin makan, kamu berkata “Nyak ....”",
    options: { A: "bettoh", B: "bettong", C: "dahago", D: "maghing" },
    answer: "A",
    explanation: "Bettoh = lapar. Bettong = kenyang, dahago = haus, maghing = sakit."
  },
  {
    id: 20,
    bab: "Bab 1 – Bebalahan",
    question: "“Nyak maghing” berarti ....",
    options: { A: "aku lapar", B: "aku haus", C: "aku senang", D: "aku sakit" },
    answer: "D",
    explanation: "Maghing = sakit, jadi “Nyak maghing” berarti “Aku sakit”."
  },
  {
    id: 21,
    bab: "Bab 1 – Bebalahan",
    question: "Pasangan kata penunjuk waktu dan artinya yang tepat adalah ....",
    options: { A: "hayu – pagi", B: "dawah – malam", C: "dibbi – siang", D: "dabingi – sore" },
    answer: "A",
    explanation: "Hayu = pagi, dawah = siang, dibbi = sore, dabingi = malam. Hanya “hayu – pagi” yang benar."
  },
  {
    id: 22,
    bab: "Bab 1 – Bebalahan",
    question: "“Dang cawa khuta!” berarti ....",
    options: {
      A: "Ayo berbicara keras!",
      B: "Jangan berbohong!",
      C: "Jangan berbicara jorok!",
      D: "Silakan berbicara!"
    },
    answer: "C",
    explanation: "Dang = jangan, cawa = bicara, khuta = jorok. Ungkapan ini mengingatkan kita menjaga tata krama saat bebalahan."
  },
  {
    id: 23,
    bab: "Bab 1 – Bebalahan",
    question: "“Bak” dalam bahasa Lampung berarti ....",
    options: { A: "ibu", B: "ayah", C: "kakek", D: "kakak laki-laki" },
    answer: "B",
    explanation: "Bak = ayah. Ibu = ina, kakek = datuk, kakak laki-laki = abang."
  },
  {
    id: 24,
    bab: "Bab 1 – Bebalahan",
    question: "Sikap yang baik ketika melakukan bebalahan adalah ....",
    options: {
      A: "memotong pembicaraan teman",
      B: "berbicara dengan suara keras",
      C: "bermain gawai saat lawan bicara berbicara",
      D: "menyimak dan bergantian berbicara"
    },
    answer: "D",
    explanation: "Bebalahan yang baik dilakukan dengan menyimak, bergantian berbicara, dan menggunakan bahasa yang sopan."
  },
  {
    id: 25,
    bab: "Bab 1 – Bebalahan",
    question: "Kalimat sapaan yang paling sopan kepada guru adalah ....",
    options: {
      A: "“Hei, api kabar?”",
      B: "“Tabik pun, Bu Guru. Api kabar?”",
      C: "“Api kabar, hei!”",
      D: "“Niku, api kabar?”"
    },
    answer: "B",
    explanation: "Sapaan kepada guru perlu diawali ungkapan hormat “Tabik pun” dan disertai sebutan yang sopan."
  },
  {
    id: 26,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan dalam bahasa Lampung adalah ....",
    options: { A: "pantun", B: "puisi", C: "teka-teki", D: "peribahasa" },
    answer: "C",
    explanation: "Teteduhan adalah teka-teki, yaitu pertanyaan berupa gambaran atau ciri sesuatu yang harus ditebak jawabannya."
  },
  {
    id: 27,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Ciri teteduhan adalah ....",
    options: {
      A: "berisi gambaran atau ciri sesuatu yang harus ditebak jawabannya",
      B: "berisi nasihat untuk orang tua",
      C: "berisi salam pembuka dan penutup",
      D: "berisi cerita panjang dengan banyak tokoh"
    },
    answer: "A",
    explanation: "Teteduhan terdiri atas pertanyaan berupa ciri-ciri benda atau hal tertentu, lalu pendengar menebak jawabannya."
  },
  {
    id: 28,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Manfaat bermain teteduhan adalah ....",
    options: {
      A: "menambah beban belajar siswa",
      B: "hanya untuk menghafal angka",
      C: "menggantikan semua pelajaran",
      D: "melatih berpikir, menambah kosakata, dan menghibur"
    },
    answer: "D",
    explanation: "Teteduhan melatih daya pikir, memperkaya kosakata bahasa Lampung, sekaligus menjadi hiburan."
  },
  {
    id: 29,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teka-teki silang (TTS) adalah ....",
    options: {
      A: "teka-teki berbentuk puisi",
      B: "teka-teki berupa kotak-kotak yang diisi jawaban mendatar dan menurun",
      C: "cerita bergambar",
      D: "percakapan antara dua orang"
    },
    answer: "B",
    explanation: "TTS berupa kotak-kotak yang diisi huruf sebagai jawaban pertanyaan, disusun mendatar dan menurun sehingga ada huruf yang bersilangan."
  },
  {
    id: 30,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Kotak berwarna hitam pada teka-teki silang berfungsi sebagai ....",
    options: {
      A: "tempat menulis jawaban",
      B: "tempat menulis nama pembuat",
      C: "pembatas yang tidak diisi huruf",
      D: "tempat menulis nilai"
    },
    answer: "C",
    explanation: "Kotak hitam adalah pembatas antarjawaban dan tidak diisi huruf."
  },
  {
    id: 31,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Langkah awal yang tepat saat mengisi teka-teki silang adalah ....",
    options: {
      A: "mengisi jawaban yang paling diyakini lebih dulu, lalu memakai huruf yang bersilangan sebagai petunjuk",
      B: "mengisi kotak secara acak",
      C: "menghitamkan semua kotak",
      D: "menyalin jawaban teman"
    },
    answer: "A",
    explanation: "Jawaban yang sudah pasti menjadi petunjuk huruf untuk jawaban lain yang bersilangan dengannya."
  },
  {
    id: 32,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Hidup di air, bersisik, dan bernapas dengan insang.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "buwak", B: "hukhang", C: "gaghak", D: "iwa" },
    answer: "D",
    explanation: "Iwa = ikan. Buwak = kue, hukhang = udang, gaghak = kepiting."
  },
  {
    id: 33,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Bercapit dua dan berjalan menyamping.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "iwa", B: "gaghak", C: "gellong", D: "buwak" },
    answer: "B",
    explanation: "Gaghak = kepiting. Iwa = ikan, gellong = cacing, buwak = kue."
  },
  {
    id: 34,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Dipakai sebagai alas kepala ketika tidur.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "battal", B: "kaco", C: "duppit", D: "pacul" },
    answer: "A",
    explanation: "Battal = bantal. Kaco = kaca, duppit = dompet, pacul = cangkul."
  },
  {
    id: 35,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Tempat menyimpan uang, biasa dibawa di saku atau tas.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "battal", B: "gudu", C: "duppit", D: "cubik" },
    answer: "C",
    explanation: "Duppit = dompet. Battal = bantal, gudu = botol, cubik = cangkir."
  },
  {
    id: 36,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Alat petani untuk menggemburkan tanah, bertangkai panjang.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "kebus", B: "pacul", C: "badik", D: "jan" },
    answer: "B",
    explanation: "Pacul = cangkul. Kebus = kipas, badik = senjata tajam sejenis pisau, jan = tangga."
  },
  {
    id: 37,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Keluar dari api yang membakar, naik ke atas, dan berwarna kelabu.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "imbun", B: "henni", C: "humbak", D: "hasok" },
    answer: "D",
    explanation: "Hasok = asap. Imbun = embun, henni = pasir, humbak = ombak."
  },
  {
    id: 38,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Titik-titik air dingin yang menempel di daun pada pagi hari.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "imbun", B: "hasok", C: "henni", D: "humbak" },
    answer: "A",
    explanation: "Imbun = embun. Hasok = asap, henni = pasir, humbak = ombak."
  },
  {
    id: 39,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Penghubung dua sisi sungai agar orang dapat menyeberang.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "jan", B: "kalai", C: "jambat", D: "kebus" },
    answer: "C",
    explanation: "Jambat = jembatan. Jan = tangga, kalai = rantai, kebus = kipas."
  },
  {
    id: 40,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Alat untuk naik ke tempat yang lebih tinggi, memiliki banyak pijakan.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "abik", B: "jan", C: "apay", D: "kebus" },
    answer: "B",
    explanation: "Jan = tangga. Abik = kain panjang, apay = tikar, kebus = kipas."
  },
  {
    id: 41,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Buah berkulit duri tajam, aromanya sangat menyengat, dijuluki raja buah.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "geddang", B: "cabi", C: "jahik", D: "dakhuyyan" },
    answer: "D",
    explanation: "Dakhuyyan = durian. Geddang = pepaya, cabi = cabai, jahik = jahe."
  },
  {
    id: 42,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Buah berdaging oranye, biji hitam di tengah, pohonnya tidak bercabang.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "geddang", B: "dakhuyyan", C: "cabi", D: "hayum" },
    answer: "A",
    explanation: "Geddang = pepaya. Dakhuyyan = durian, cabi = cabai, hayum = bayam."
  },
  {
    id: 43,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Bumbu dapur berasa pedas, ada yang berwarna merah dan hijau.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "jahik", B: "biyas", C: "cabi", D: "hayum" },
    answer: "C",
    explanation: "Cabi = cabai. Jahik = jahe, biyas = beras, hayum = bayam."
  },
  {
    id: 44,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Bulir-bulir putih yang dimasak menjadi nasi.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "buwak", B: "biyas", C: "hayum", D: "iwa" },
    answer: "B",
    explanation: "Biyas = beras. Buwak = kue, hayum = bayam, iwa = ikan."
  },
  {
    id: 45,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Teteduhan: “Dikibas-kibaskan agar badan terasa sejuk.” Jawabannya dalam bahasa Lampung adalah ....",
    options: { A: "battal", B: "kalai", C: "apay", D: "kebus" },
    answer: "D",
    explanation: "Kebus = kipas. Battal = bantal, kalai = rantai, apay = tikar."
  },
  {
    id: 46,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Pada teka-teki silang, jawaban mendatar nomor 1 terdiri atas 3 kotak dengan petunjuk “ibu”. Jawaban dalam bahasa Lampung yang tepat adalah ....",
    options: { A: "ina", B: "bak", C: "iwa", D: "api" },
    answer: "A",
    explanation: "Ina = ibu (3 huruf). Bak = ayah, iwa = ikan, api = apa."
  },
  {
    id: 47,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Jawaban mendatar nomor 1 adalah INA. Jawaban menurun nomor 2 dimulai dari huruf I pada jawaban tersebut, terdiri atas 3 kotak, dengan petunjuk “dia”. Jawaban yang tepat adalah ....",
    options: { A: "nyak", B: "niku", C: "iya", D: "ina" },
    answer: "C",
    explanation: "Iya = dia, terdiri atas 3 huruf (I-Y-A) dan berawalan I, sesuai dengan huruf pertama INA."
  },
  {
    id: 48,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Sebuah jawaban TTS terdiri atas 5 kotak dengan huruf kedua “I” dan petunjuk “beras”. Jawabannya adalah ....",
    options: { A: "buwak", B: "biyas", C: "hasok", D: "imbun" },
    answer: "B",
    explanation: "Biyas = beras, terdiri atas B-I-Y-A-S sehingga huruf keduanya I."
  },
  {
    id: 49,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Jawaban TTS untuk petunjuk “jembatan” terdiri atas 6 kotak dengan huruf ketiga “M”. Jawabannya adalah ....",
    options: { A: "battal", B: "duppit", C: "imbun", D: "jambat" },
    answer: "D",
    explanation: "Jambat = jembatan, tersusun J-A-M-B-A-T sehingga huruf ketiganya M dan jumlahnya 6 huruf."
  },
  {
    id: 50,
    bab: "Bab 2 – Teteduhan & TTS",
    question: "Dalam TTS, petunjuk “kaca” memerlukan 4 kotak. Kata bahasa Lampung yang tepat adalah ....",
    options: { A: "kaco", B: "kalai", C: "kebus", D: "kaccing" },
    answer: "A",
    explanation: "Kaco = kaca (K-A-C-O, 4 huruf)."
  }
];
