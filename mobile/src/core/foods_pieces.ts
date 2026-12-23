// "3 tane mantı", "10 adet patates kızartması" gibi sayılan yiyecekler için bir parçanın ağırlığı (g).
// Ölçüsü porsiyon, kâse, avuç ya da kaşık olan besinlerde kullanılır; tablo sırasıyla denenir, ilk uyan geçerlidir.
// Desenler, adın Türkçe harfleri sadeleştirilmiş hâlinde aranır.

// Ağırlığı 0 olanlar tane ile sayılmaz (sulu, ezme ya da karışık yemekler).
const PIECES: [RegExp, number][] = [
  [/graten|pure|yemegi|omlet|menemen|yumurta|komposto|recel|ezme|sutlac|muhallebi|asure|yogurt|yulaf|iskender|salata|pilav ustu|musakka|oturtma|gogsu (tatlisi|kazandibi)|kazandibi|firinda balik|kremantar|poke|tabagi|cacik|kisir/, 0],
  // Tane tane sayılan yemekler
  [/hingel|manti kizartma/, 12], [/manti/, 4], [/tortellini|ravioli|gnocchi/, 6], [/dumpling|gyoza|dim ?sum|momo/, 25],
  [/icli kofte/, 80], [/cig kofte/, 20], [/sini kofte/, 100], [/misket kofte|eksili kofte|sulu kofte|terbiyeli kofte/, 15],
  [/dalyan kofte|rulo kofte/, 60], [/mercimek kofte|patates kofte|bulgur kofte|nohut kofte|sebze kofte/, 30],
  [/kofteli|kofte burger|kofte ekmek/, 25], [/kofte/, 30], [/falafel/, 20], [/nugget/, 18], [/citir tavuk/, 25], [/pane tavuk|tavuk pane|sinitzel|schnitzel/, 150],
  [/midye dolma/, 20], [/midye/, 8], [/karides/, 8], [/kalamar/, 10], [/istiridye/, 15], [/ahtapot/, 20],
  [/(sarma|sarmasi)$/, 15], [/lahana dolma/, 50], [/biber dolma/, 90], [/kabak dolma|patlican dolma|domates dolma/, 100],
  [/enginar dolma/, 150], [/kabak cicegi/, 25], [/(dolma|dolmasi)$/, 70], [/mucver/, 40],
  [/imam bayildi|karniyarik/, 220], [/kumpir/, 400], [/makarna|spagetti|penne|eriste|noodle|pilav|corba|fusilli|tagliatelle|linguine|fettuc|kinoa|bulgur|pirinc/, 0],
  [/elma dilim|patates dilim/, 15], [/patates kroket/, 25], [/patates (kizart|tava)|kizarmis patates|firin.* patates|parmak patates|sweet potato fries/, 7],
  [/sogan halka/, 15], [/mozzarella (stick|cubu)/, 30], [/sigara bore/, 25], [/pacanga/, 80], [/kroket/, 25],
  [/patlican kizart|kabak kizart|patlican tava|kabak tava/, 15], [/biber kizart/, 25], [/karnabahar|brokoli/, 20], [/bruksel/, 18],
  [/lokma|tulumba/, 15], [/profiterol/, 25], [/hanim gobegi|vezir parmagi|kalburabasti|sekerpare|dilber dudagi/, 40],
  [/kunefe|katmer/, 180], [/kadayif/, 80], [/kabak tatlisi/, 60], [/ayva tatlisi|armut tatlisi/, 150], [/incir tatlisi/, 40],
  // Balıklar: ayıklanmış, bir balığın yenen kısmı (iri balıklarda bir dilim)
  [/hamsi/, 10], [/gumus baligi|^gumus|firinda gumus/, 6], [/istavrit/, 25], [/sardalya/, 25], [/barbun(?!ya)|tekir/, 35], [/mezgit|izmarit|kupes/, 50],
  [/cinekop|sarikanat|zargana|mirmir/, 90], [/uskumru|kolyoz|lufer|tirsi|karagoz/, 130], [/levrek|cupra|cipura|alabalik|mercan|kefal|sinarit|fangri|iskorpit/, 170],
  [/somon|palamut|torik|orkinos|kilic|kalkan|lahos|orfoz|akya|morina|yayin|sazan|dil baligi|pisi|turna|tilapia|pangas|istakoz|yengec|balik/, 130],
  // Et ve tavuk parçaları
  [/kanat/, 35], [/baget/, 65], [/kalca/, 100], [/but\b/, 110], [/incik/, 200], [/pirzola/, 60], [/bonfile|fileto|gogus|gogsu/, 130], [/antrikot|kontrfile|biftek|kulbasti|steak/, 180],
  [/bildircin/, 110], [/taslik|yurek|ciger|bobrek/, 25], [/sosis/, 40], [/sucuk/, 8],
  // Meyve ve sebze
  [/yaban mersini|frenk uzumu|kusburnu/, 1.5], [/kizilcik|dut|alic/, 3], [/kiraz|visne/, 8], [/bogurtlen|ahududu/, 4], [/kuru uzum/, 0.5], [/uzum/, 6],
  [/karpuz|kavun|ananas/, 0], [/mantar/, 18], [/patlican/, 200], [/^(haslanmis |cig )?kabak$/, 180], [/havuc/, 70], [/patates/, 150], [/pirasa/, 100],
  [/enginar/, 120], [/kuskonmaz/, 15], [/bamya/, 8], [/taze fasulye/, 6], [/pancar/, 90], [/kereviz/, 250], [/salgam/, 120], [/yer elmasi/, 40], [/cherry/, 12],
  // Kuruyemiş
  [/makademya|pekan/, 2.5], [/brezilya/, 5], [/ceviz/, 5], [/findik/, 1.5], [/badem/, 1.2], [/kaju/, 1.6], [/yer fistigi/, 1], [/antep/, 0.7],
  [/cam fistigi/, 0.2], [/leblebi|kavrulmus nohut/, 0.4], [/kabak cekirdegi/, 0.25], [/cekirde/, 0.1], [/kuru (armut|seftali|ayva|muz|ananas)/, 12], [/kuru cilek/, 2], [/kizilcik/, 0.6],
  // Atıştırmalık
  [/patlamis misir/, 0.3], [/cips|nachos/, 2], [/cubuk kraker|susamli cubuk/, 1.5], [/balik kraker/, 1], [/kraker|cizi|tatkrak/, 4], [/krispi/, 3], [/yupo|jelibon/, 3],
  [/zeytin(?!yag)/, 4],
];

/** Lokmalık etler: tek başına sayılmaz ("1 tane adana" bir porsiyondur) ama "5 parça kuşbaşı" denir */
export function chunkGrams(name: string, group: string): number | undefined {
  return ['et', 'ana', 'fastfood'].includes(group) && /kusbasi|kavurma|sote|guvec|tandir|haslama|haslanmis (et|tavuk|hindi)|gulas|yahni|kebab|kebap|sis\b|kaburga|doner|kokorec|adana|beyti/.test(name) ? 20 : undefined;
}

/** Bir parçanın ağırlığı; bilinmiyorsa ya da tane ile sayılmıyorsa undefined */
export function pieceGrams(name: string, unit: string, group: string): number | undefined {
  if (['adet', 'dilim', 'bardak', 'kutu', 'şişe', 'paket', 'fincan', 'kupa', 'kadeh', 'top', 'şiş', 'küp', 'tek', 'diş'].includes(unit) && !(unit === 'paket' && group === 'tatli')) return undefined;
  if (['icecek', 'corba', 'diger', 'salata'].includes(group) && !/kofte|dolma|sarma|^brokoli|tursu/.test(name)) return undefined;
  // "Mantarlı tavuk" mantar değildir: niteleyiciler atılır; zeytinyağlı/etli sebze yemekleri sayılmaz (enginar dışında)
  if (/^(zeytinyagli|etli|kiymali|firinda) (?!enginar|yaprak|lahana|biber|kabak (dolma|cice)|dolma|sarma|patlican dolma|.*(dolma|sarma))/.test(name) && group === 'ana' && !/kofte|patates|manti/.test(name)) return undefined;
  const words = name.split(' ');
  const core = words.filter((w, i) => i === words.length - 1 || !/(li|lu)$/.test(w)).join(' ');
  if (/(sote|guvec|yahni|kebabi|kebap|kavurma)$/.test(core) || (group === 'ana' && /^(tavuk|et|kuzu|hindi|dana)$/.test(core))) return undefined;
  for (const [re, g] of PIECES) if (re.test(core)) return g || undefined;
  return group === 'kuruyemis' ? 1 : undefined;
}
