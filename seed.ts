import { db } from "./db";
import { categories, prayers } from "./db/schema";

const categoriesData = [
  {
    slug: "pagi",
    name: "Pagi & Sore",
    icon: "🌅",
  },
  {
    slug: "malam",
    name: "Malam",
    icon: "🌙",
  },
  {
    slug: "harian",
    name: "Harian",
    icon: "📿",
  },
  {
    slug: "ibadah",
    name: "Ibadah",
    icon: "🕌",
  },
  {
    slug: "perjalanan",
    name: "Perjalanan",
    icon: "✈️",
  },
  {
    slug: "lainnya",
    name: "Lainnya",
    icon: "📚",
  },
];

const prayersData = [
  {
    categorySlug: "pagi",
    title: "Doa Bangun Tidur",
    arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ",
    latin: "Alhamdu lillahil-lathee ahyana ba'da ma amatana wa ilayhin-nushoor",
    translation: "Segala puji bagi Allah yang menghidupkan kami setelah Dia mematikan kami, dan kepada-Nya kami akan dikembalikan",
    source: "HR. Bukhari",
    benefit: "Dijamin surga bagi yang membacanya",
  },
  {
    categorySlug: "pagi",
    title: "Doa Keluar Rumah",
    arabic: "بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
    latin: "Bismillahi, tawakkaltu 'alallah, wa la hawla wa la quwwata illa billah",
    translation: "Dengan nama Allah, aku bertawakal kepada Allah, tiada daya dan kekuatan kecuali dengan Allah",
    source: "HR. Abu Dawud",
    benefit: "Didoakan oleh malaikat agar diberi petunjuk dan diampuni dosanya",
  },
  {
    categorySlug: "harian",
    title: "Doa Sebelum Makan",
    arabic: "اللَّهُمَّ بَارِكْ لَنَا فِيمَا رَزَقْتَنَا وَقِنَا عَذَابَ النَّارِ",
    latin: "Allahumma baarik lana fiima rozaqtana wa qinaa 'adzaa bannaar",
    translation: "Ya Allah, berkahilah rezeki yang Engkau berikan kepada kami dan peliharalah kami dari siksa api neraka",
    source: "HR. Tirmidzi",
    benefit: "Menghapus dosa-dosa kecil",
  },
  {
    categorySlug: "harian",
    title: "Doa Sesudah Makan",
    arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِينَ",
    latin: "Alhamdu lillahil-lathee at'amana wa saqana wa ja'alana muslimeen",
    translation: "Segala puji bagi Allah yang telah memberi makan dan minum kami, serta menjadikan kami sebagai orang Islam",
    source: "HR. Muslim",
    benefit: "Allah ridha atas pujian tersebut",
  },
  {
    categorySlug: "malam",
    title: "Doa Sebelum Tidur",
    arabic: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا",
    latin: "Bismika Allahumma amutu wa ahya",
    translation: "Dengan nama-Mu Ya Allah, aku mati dan aku hidup",
    source: "HR. Bukhari",
    benefit: "Dijaga oleh malaikat saat tidur",
  },
  {
    categorySlug: "ibadah",
    title: "Doa Sujud",
    arabic: "سُبْحَانَكَ اللَّهُمَّ رَبَّنَا وَبِحَمْدِكَ اللَّهُمَّ اغْفِرْ لِي",
    latin: "Subhanaka Allahumma rabbana wa bihamdika, Allahumma ghfir li",
    translation: "Maha Suci Engkau ya Allah Tuhan kami, dan segala puji bagi-Mu. Ya Allah, ampunilah dosaku",
    source: "HR. Bukhari",
    benefit: "Dijamin surga",
  },
  {
    categorySlug: "perjalanan",
    title: "Doa Bepergian",
    arabic: "اللَّهُمَّ إِنَّا نَسْأَلُكَ فِي سَفَرِنَا هَذَا الْبِرَّ وَالتَّقْوَى، وَمِنَ الْعَمَلِ مَا تَرْضَى",
    latin: "Allahumma inna nas'aluka fi safarina hadhal-birra wat-taqwa, minal-'amali ma tardha",
    translation: "Ya Allah, sesungguhnya kami memohon kepada-Mu kebaikan dan ketakwaan dalam perjalanan kami ini, dan amal yang Engkau ridai",
    source: "HR. Tirmidzi",
    benefit: "Dilindungi Allah sepanjang perjalanan",
  },
  {
    categorySlug: "harian",
    title: "Doa Masuk Masjid",
    arabic: "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ",
    latin: "Allahumma iftah li abwaba rahmatik",
    translation: "Ya Allah, bukalah untukku pintu-pintu rahmat-Mu",
    source: "HR. Muslim",
    benefit: "Mendapat rahmat Allah",
  },
  {
    categorySlug: "harian",
    title: "Doa Keluar Masjid",
    arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ",
    latin: "Allahumma inni as'aluka min fadlik",
    translation: "Ya Allah, sesungguhnya aku memohon karunia-Mu",
    source: "HR. Muslim",
    benefit: "Mendapat karunia dan keberkahan Allah",
  },
  {
    categorySlug: "lainnya",
    title: "Doa Kedua Orang Tua",
    arabic: "رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا",
    latin: "Rabbi ighfir li, wa li walidayya, warham huma kama rabbayani saghira",
    translation: "Tuhanku, ampunilah dosaku dan (dosa) kedua orang tuaku. Sayangilah keduanya sebagaimana keduanya menyayangiku di waktu aku kecil",
    source: "QS. Al-Isra: 24",
    benefit: "Mendapat keberkatan dan doa dari orang tua",
  },
  {
    categorySlug: "pagi",
    title: "Doa Memakai Pakaian",
    arabic: "الْحَمْدُ لِلَّهِ الَّذِي كَسَانِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ",
    latin: "Alhamdu lillahil-lathee kasani hadza wa rozaqanihi min ghayri hawlin minni wa la quwwah",
    translation: "Segala puji bagi Allah yang telah memberi pakaian ini kepadaku dan memberikan rezeki kepadaku tanpa daya dan kekuatan dariku",
    source: "HR. Abu Dawud",
    benefit: "Dihapuskan dosa-dosa masa lalu",
  },
  {
    categorySlug: "ibadah",
    title: "Doa Setelah Adzan",
    arabic: "اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ",
    latin: "Allahumma rabba hadzihid-da'watit-tammah, was-salatil-qaimah, ati Muhammadal-wasilata wal-fadilah",
    translation: "Ya Allah, Tuhan panggilan yang sempurna ini dan shalat yang didirikan, berikanlah wasilah dan keutamaan kepada Muhammad",
    source: "HR. Bukhari",
    benefit: "Mendapat syafaat Nabi di hari kiamat",
  },
];

async function seed() {
  console.log("🌱 Starting database seed...\n");

  try {
    // Clear existing data
    console.log("🧹 Clearing existing data...");
    await db.delete(prayers);
    await db.delete(categories);
    console.log("✅ Data cleared\n");

    // Insert categories
    console.log("📁 Inserting categories...");
    const insertedCategories = await db.insert(categories).values(categoriesData).returning();
    console.log(`✅ Inserted ${insertedCategories.length} categories\n`);

    // Create a map of category slug to ID
    const categoryMap = new Map(
      insertedCategories.map((cat) => [cat.slug, cat.id])
    );

    // Insert prayers with correct category IDs
    console.log("📿 Inserting prayers...");
    const prayersWithCategoryIds = prayersData.map((prayer) => ({
      categoryId: categoryMap.get(prayer.categorySlug)!,
      title: prayer.title,
      arabic: prayer.arabic,
      latin: prayer.latin,
      translation: prayer.translation,
      source: prayer.source,
      benefit: prayer.benefit,
    }));

    const insertedPrayers = await db.insert(prayers).values(prayersWithCategoryIds).returning();
    console.log(`✅ Inserted ${insertedPrayers.length} prayers\n`);

    console.log("✨ Seed completed successfully!");
    console.log("\n📊 Summary:");
    console.log(`   - Categories: ${insertedCategories.length}`);
    console.log(`   - Prayers: ${insertedPrayers.length}`);
    console.log("\n🎉 Database is ready!");
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
}

seed();
