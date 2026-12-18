export type RuleStatus = "beklemede" | "uygun" | "gec" | "kismi" | "kirmizi_bayrak";
export type KitchenMode = "icerde" | "catering";

export interface RuleContext {
  kitchenMode: KitchenMode;
  poolActive: boolean;
}

export interface RuleItem {
  id: string;
  phase: "faz1" | "faz2";
  category: string;
  blocker: boolean;
  requiresPoolActive?: boolean;
  title: string;
  law: string;
  reason: string | ((ctx: RuleContext) => string);
  risk: string;
  action: string;
  recourse: string;
}

export const RULES: RuleItem[] = [
  // FAZ 1: ÖN CHECK (MALİ, TİCARİ, DİJİTAL & VELİ KURGUSU)
  {
    id: "F1-SGK-YAP",
    phase: "faz1",
    category: "SGK",
    blocker: true,
    title: "60 Aylık SGK Yapılandırma (200.000 TL/ay) Bütünlüğü",
    law: "5510 sayılı Kanun & SGK yapılandırma hükümleri",
    reason: "Yapılandırma bozulursa tüm borç gecikme zammı ve icra baskısıyla tek seferde muaccel olur.",
    risk: "Bozulma halinde icra/e-haciz, kasa/POS bloke ve teşvik iptali.",
    action: "Taksit dökümünü ve olası bozulma farkını devir bedelinden mahsup et.",
    recourse: "Devir öncesi SGK yapılandırma fark, faiz ve cezaları satıcıya rücu edilir.",
  },
  {
    id: "F1-SGK-GEC",
    phase: "faz1",
    category: "SGK",
    blocker: true,
    title: "SGK Taksit Gecikmesi ve İhlal Sayacı",
    law: "6183 sayılı Kanun & SGK tecil/taksit ihlal esasları",
    reason: "Taksit atlama hakkı dolduysa veya cari prim ödenmiyorsa yapılandırma fiilen düşmüş olabilir.",
    risk: "Müteselsil/idari takip, teşvik geri istemi ve hesaplara bloke.",
    action: "Son 6 aylık ödeme dekontu ve cari borçsuzluk yazısını devir öncesi zorunlu al.",
    recourse: "Devir öncesi taksit gecikmesi ve teşvik iadesi satıcı sorumluluğundadır.",
  },
  {
    id: "F1-331-KASA",
    phase: "faz1",
    category: "Mali & Vergi",
    blocker: false,
    title: "331 Ortaklara Borçlar & 100 Kasa Şişkinliği",
    law: "5520 sayılı KVK & VUK kayıt doğruluğu",
    reason: "Bilançodaki 331 (ortaklara borç) ve 100 (kasa) bakiyeleri gerçek dışıysa vergi incelemesinde adat/ceza doğar.",
    risk: "Adat, vergi ziyaı cezası ve devir sonrası satıcıya nakit çıkış ihtilafı.",
    action: "YMM mutabakatı yap; satıcı lehine 331 alacağı varsa devirde feragat/temlik al.",
    recourse: "Gerçek dışı 100/331 kaynaklı vergi, adat ve cezalar satıcıya aittir.",
  },
  {
    id: "F1-VELI",
    phase: "faz1",
    category: "Ticari & Öğrenci",
    blocker: false,
    title: "Peşin Tahsilat (Ertelenmiş Gelir) & 19k/25k Ücret Makası",
    law: "6098 sayılı TBK (sözleşme devri) & veli/hizmet iade yükümlülükleri",
    reason: "Eski sahip dönemlik peşin tahsilat yapıp kasayı boşaltmış olabilir; mevcut 20 öğrenci (19.000 TL) ile taşınan 24 öğrenci (25.000 TL) arasındaki makas veli gerilimi yaratır.",
    risk: "Hizmeti verip tahsilatı alamama, toplu veli ayrılığı ve iade talepleri.",
    action: "Öğrenci bazlı tahsilat mutabakatı yap; peşin alınmış bakiye kadar bedelden düş veya emanette tut.",
    recourse: "Devir öncesi velilerden tahsil edilmiş ancak devir sonrasına ait eğitim/hizmet iadeleri satıcıya aittir.",
  },
  {
    id: "F1-DIJITAL",
    phase: "faz1",
    category: "Dijital & Marka",
    blocker: false,
    title: "Domain, Google İşletme, Sosyal Medya ve Marka Tescil Mülkiyeti",
    law: "6769 sayılı Sınai Mülkiyet Kanunu & 6698 sayılı KVKK",
    reason: "Dijital varlıklar ve telefon hatları şahıs üzerindeyse devir günü erişim kaybı ve marka uyuşmazlığı yaşanır.",
    risk: "Yerel SEO/harita kaybı, yeniden tabela/reklam maliyeti ve KVKK ihlali.",
    action: "Devir protokolüne tüm hesap/domain/veri devri ve taahhütsüz şifre/yetki teslimi ekle.",
    recourse: "Kuruma ait dijital hesaplar ve marka kullanımından doğan devir öncesi talepler satıcıya rücu edilir.",
  },

  // FAZ 2: KURUM KONTROLLERİ (MEVZUAT, YÖNERGE & MÜLKİ GEREKLİLİKLER)
  {
    id: "F2-ASHB",
    phase: "faz2",
    category: "Aile ve Sosyal Hizmetler",
    blocker: true,
    title: "5. Madde Temsilci Şartları & Hisse Devri Türü",
    law: "Özel Kreş ve Gündüz Bakımevleri Yönetmeliği (m. 5 & 2025 sonu değişiklikleri)",
    reason: "Yeni temsilci kimlik, adli sicil ve öğrenim şartlarını sağlamazsa veya işlem yeni açılışa dönerse devir durur.",
    risk: "Ruhsat/temsilci onayı reddi, 80 kapasite kaybı veya faaliyet durdurma.",
    action: "İl Müdürlüğünden işlem türü ve temsilci evrak onayını yazılı almadan ödeme takvimini bağlama.",
    recourse: "Devir öncesi mevzuat/ceza kaynaklı ret ve ruhsat kayıplarında satıcı tazmin eder.",
  },
  {
    id: "F2-ISKAN-CINS",
    phase: "faz2",
    category: "Belediye & Tapu",
    blocker: true,
    title: "İskan, Cins Tashihi ve Numarataj (6784. Sk. No:43)",
    law: "3194 sayılı İmar Kanunu, Tapu Sicili Tüzüğü & Ruhsat Yönetmeliği",
    reason: "İskansız yapı, cins tashihi eksiği veya numarataj uyuşmazlığı ruhsat devamlılığını ve sigorta geçerliliğini bozar.",
    risk: "Ruhsat iptali, yıkım/ceza ve sigorta hasar reddi.",
    action: "Çiğli Belediyesi ve tapuda bağımsız bölümün kurum kullanımını çapraz doğrula.",
    recourse: "Devir öncesi imar/iskan/cins aykırılıkları ve cezalar satıcıya rücu edilir.",
  },
  {
    id: "F2-YANGIN",
    phase: "faz2",
    category: "İtfaiye",
    blocker: true,
    title: "İtfaiye Yangın Yeterlilik Raporu & Kapasite Uyumu",
    law: "Binaların Yangından Korunması Hakkında Yönetmelik",
    reason: "80 kapasiteli yerleşim planı ile yangın raporu, tahliye yolları ve alarm/tüp bakımları örtüşmezse kurum açılamaz.",
    risk: "Faaliyetten men ve yangın/hasar sigortasında kapsam dışı kalma.",
    action: "Güncel itfaiye raporunu, periyodik bakım formlarını ve fiili acil çıkışları eşleştir.",
    recourse: "Devir tarihindeki yangın/donanım eksikleri ve cezalar satıcıya aittir.",
  },
  {
    id: "F2-HAVUZ",
    phase: "faz2",
    category: "İl Sağlık",
    blocker: true,
    requiresPoolActive: true,
    title: "Havuz Hijyen/Analiz, Bariyer ve Gözetim",
    law: "Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları Hakkında Yönetmelik",
    reason: "Çocuk yüzme etkinliğinde su kalitesi, filtrasyon, bariyer ve cankurtaran/eğitmen eksiği doğrudan can güvenliği riskidir.",
    risk: "Mühürleme, ağır idari/cezai sorumluluk ve veli güveninin çökmesi.",
    action: "İl Sağlık yazılı teyidi, güncel analiz raporu ve yüzme poliçesi olmadan havuzu açma.",
    recourse: "Devir öncesi havuz kaynaklı ceza, mühürleme ve hasarlar satıcıya rücu edilir.",
  },
  {
    id: "F2-TARIM",
    phase: "faz2",
    category: "İlçe Tarım",
    blocker: false,
    title: "Mutfak / Catering Kayıt-Onay, Numune ve Ceza Geçmişi",
    law: "5996 sayılı Veteriner Hizmetleri, Bitki Sağlığı, Gıda ve Yem Kanunu",
    reason: (ctx) =>
      ctx.kitchenMode === "icerde"
        ? "Kurum içi üretimde hijyen, şahit numune ve soğuk zincir doğrudan denetlenir."
        : "Catering kullanımında taşeron gıda kayıt/onay belgesi ve rücu zinciri kritik hale gelir.",
    risk: "Gıda zehirlenmesi, idari para cezası ve kurum itibar kaybı.",
    action: "İlçe Tarım kayıt/ceza sorgusu yap; sözleşmeye gıda/catering rücu maddesi ekle.",
    recourse: "Devir öncesi mutfak veya catering kaynaklı 5996 sayılı Kanun cezaları satıcıya rücu edilir.",
  },
  {
    id: "F2-RUCU",
    phase: "faz2",
    category: "Noter & Sözleşme",
    blocker: true,
    title: "Noter Rücu, Emanet/Bloke ve Gizli Borç Maddeleri",
    law: "6102 sayılı TTK & 6098 sayılı TBK (beyan-tekeffül)",
    reason: "Devir öncesi doğan vergi, SGK, kıdem, dava ve idari cezalar sözleşmede ayrıştırılmazsa alıcıya kalır.",
    risk: "Tahsil edilemeyen tazminat, bloke edilen taksitler ve uzun süreli ihtilaf.",
    action: "Emanet/bloke ödeme ve tam rücu maddesini noter metnine zorunlu eklet.",
    recourse: "Tüm devir öncesi dönem borç ve cezalarında satıcı gayrikabili rücu sorumludur.",
  },
];
