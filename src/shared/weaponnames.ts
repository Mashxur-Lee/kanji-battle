// 0.9.9.9.9.9 (round 14, the owner about Convene: "your design very much looks like AI slop"): every weapon has a Japanese name, written
// with the game's brush on its banner - [the name, its reading]. A codex (four characters) and a scripture (three) have it on the cover too.
export const WEAPON_JP: Readonly<Record<string, readonly [string, string]>> = {
  verdant: ['若葉の杖', 'わかばのつえ'], blossom: ['桜花の杖', 'おうかのつえ'], moon: ['月の杖', 'つきのつえ'], wisteria: ['藤の杖', 'ふじのつえ'],
  ember: ['炎の杖', 'ほのおのつえ'], jade: ['翡翠の杖', 'ひすいのつえ'], maple: ['紅葉の杖', 'もみじのつえ'], foxfire: ['狐火の杖', 'きつねびのつえ'],
  tide: ['潮の杖', 'しおのつえ'], frost: ['霜の杖', 'しものつえ'], abyss: ['深海の杖', 'しんかいのつえ'], coral: ['珊瑚の杖', 'さんごのつえ'],
  storm: ['嵐の杖', 'あらしのつえ'], redstorm: ['赤い嵐の杖', 'あかいあらしのつえ'], skystorm: ['青い嵐の杖', 'あおいあらしのつえ'], goldstorm: ['金の嵐の杖', 'きんのあらしのつえ'],
  void: ['虚空の杖', 'こくうのつえ'], nebula: ['星雲の杖', 'せいうんのつえ'], eclipse: ['日食の杖', 'にっしょくのつえ'], aurora: ['極光の杖', 'きょっこうのつえ'],
  iron: ['鉄の剣', 'てつのけん'], bronze: ['青銅の剣', 'せいどうのけん'], jadeblade: ['翡翠の剣', 'ひすいのけん'], blackiron: ['黒鉄の剣', 'くろがねのけん'],
  longsword: ['水晶の長剣', 'すいしょうのちょうけん'], rubysword: ['紅玉の長剣', 'こうぎょくのちょうけん'], emeraldsword: ['翠玉の長剣', 'すいぎょくのちょうけん'], ambersword: ['琥珀の長剣', 'こはくのちょうけん'],
  saber: ['紫水晶の曲刀', 'むらさきすいしょうのきょくとう'], rosesaber: ['薔薇の曲刀', 'ばらのきょくとう'], tealsaber: ['青緑の曲刀', 'あおみどりのきょくとう'], obsidiansaber: ['黒曜石の曲刀', 'こくようせきのきょくとう'],
  katana: ['光輪の刀', 'こうりんのかたな'], sakurablade: ['桜の刀', 'さくらのかたな'], bloodmoon: ['赤い月の刀', 'あかいつきのかたな'], midnight: ['真夜中の刀', 'まよなかのかたな'],
  dragonfang: ['天界の剣', 'てんかいのけん'], solarblade: ['太陽の剣', 'たいようのけん'], dragonfire: ['竜炎の剣', 'りゅうえんのけん'], northstar: ['北極星の剣', 'ほっきょくせいのけん'],
  primer: ['見習いの書', 'みならいのしょ'], mossprimer: ['苔の書', 'こけのしょ'], indigoprimer: ['藍の書', 'あいのしょ'], scarletprimer: ['緋色の書', 'ひいろのしょ'],
  codex: ['蒼天の書', 'そうてんのしょ'], rubycodex: ['深紅の書', 'しんくのしょ'], emeraldcodex: ['翠玉の書', 'すいぎょくのしょ'], ivorycodex: ['象牙の書', 'ぞうげのしょ'],
  earthtome: ['大地の書', 'だいちのしょ'], claytome: ['赤土の書', 'あかつちのしょ'], mosstome: ['深い森の書', 'ふかいもりのしょ'], ashtome: ['灰の書', 'はいのしょ'],
  stonetome: ['石の書', 'いしのしょ'], lavafolio: ['溶岩の書', 'ようがんのしょ'], marblefolio: ['大理石の書', 'だいりせきのしょ'], rosefolio: ['紅水晶の書', 'べにすいしょうのしょ'],
  heaventome: ['天之書', 'てんのしょ'], nightscripture: ['夜之書', 'よるのしょ'], dawnscripture: ['暁之書', 'あかつきのしょ'], seascripture: ['海之書', 'うみのしょ'],
};
/** (round 15) the shop's things, the same way: their key (gacha.ts: SHOP) to the name and its reading */
export const SHOP_JP: Readonly<Record<string, readonly [string, string]>> = {
  'flame:purple': ['紫の炎', 'むらさきのほのお'], 'flame:sakura': ['桜の炎', 'さくらのほのお'], 'flame:rain': ['雨の炎', 'あめのほのお'], 'flame:sun': ['太陽の炎', 'たいようのほのお'],
  'flame:thunder': ['雷の炎', 'かみなりのほのお'], 'flame:harvest': ['実りの炎', 'みのりのほのお'], 'flame:starlight': ['星の炎', 'ほしのほのお'],
  'pose:twohand': ['魔力集中', 'まりょくしゅうちゅう'], 'pose:aim': ['決闘の構え', 'けっとうのかまえ'], 'pose:float': ['浮遊', 'ふゆう'],
};
