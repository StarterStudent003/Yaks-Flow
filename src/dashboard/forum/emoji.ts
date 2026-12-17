// A built-in emoji library: no download, works offline. Each entry is "emoji name words".
export interface EmojiGroup { id: string; label: string; icon: string; items: string[]; }

const G = (s: string): string[] => s.split('|').map((x) => x.trim()).filter((x) => x !== '');

export const EMOJI_GROUPS: EmojiGroup[] = [
  { id: 'trading', label: 'Trading', icon: '📈', items: G('📈 chart up bullish profit|📉 chart down bearish loss|💹 chart yen market|💰 money bag cash|💵 dollar cash|💶 euro|💷 pound|💴 yen|🪙 coin|🏦 bank|💳 card|🧾 receipt|🐂 bull|🐻 bear|🎯 target take profit|🚀 rocket moon|🔥 fire hot|💎 diamond hands|⚖️ scale balance risk|🛑 stop loss|✅ win done|❌ loss wrong|⚠️ warning caution|🔔 alert bell|⏰ alarm clock time|🕯️ candle|📊 bar chart stats|📌 pin note|🧠 brain analysis|🔍 search look|📝 notes journal|📅 calendar|🌍 world market|⏳ patience wait|🧘 calm discipline|🏆 trophy win|🥇 gold first|👑 crown king')},
  { id: 'smileys', label: 'Smileys', icon: '😀', items: G('😀 grin smile|😃 happy|😄 laugh|😁 beam|😆 squint laugh|😅 sweat smile|🤣 rofl lol|😂 joy tears|🙂 slight smile|🙃 upside down|😉 wink|😊 blush|😇 angel halo|🥰 love hearts|😍 heart eyes|🤩 star struck|😘 kiss|😗 kiss|😚 kiss closed|😋 yum tasty|😛 tongue|😜 wink tongue|🤪 zany crazy|😝 squint tongue|🤑 money mouth|🤗 hug|🤭 giggle|🤫 shush quiet|🤔 think|🤐 zipper mouth|🤨 raised brow|😐 neutral|😑 expressionless|😶 no mouth|😏 smirk|😒 unamused|🙄 eye roll|😬 grimace|😮‍💨 exhale relief|🤥 lying|😌 relieved|😔 pensive|😪 sleepy|🤤 drool|😴 sleeping|😷 mask sick|🤒 thermometer sick|🤕 bandage hurt|🤢 nauseated|🤮 vomit|🥵 hot face|🥶 cold face|🥴 woozy|😵 dizzy|🤯 mind blown|🤠 cowboy|🥳 party celebrate|😎 cool sunglasses|🤓 nerd|🧐 monocle|😕 confused|😟 worried|🙁 frown|☹️ sad|😮 open mouth wow|😯 hushed|😲 astonished|😳 flushed|🥺 pleading|😦 frowning|😧 anguished|😨 fearful|😰 anxious sweat|😥 sad relieved|😢 cry|😭 sob loud cry|😱 scream fear|😖 confounded|😣 persevere|😞 disappointed|😓 downcast sweat|😩 weary|😫 tired|🥱 yawn|😤 triumph steam|😡 angry rage|😠 angry|🤬 swearing|😈 devil smile|👿 devil angry|💀 skull|☠️ skull crossbones|💩 poop|🤡 clown|👻 ghost|👽 alien|🤖 robot')},
  { id: 'gestures', label: 'People', icon: '👍', items: G('👍 thumbs up like yes|👎 thumbs down dislike no|👌 ok perfect|🤌 pinched fingers|✌️ victory peace|🤞 crossed fingers luck|🤟 love you|🤘 rock|🤙 call me|👈 point left|👉 point right|👆 point up|👇 point down|☝️ index up|✋ raised hand stop|🤚 back hand|🖐️ hand fingers|🖖 vulcan|👋 wave hello bye|🤝 handshake deal|🙏 pray thanks please|👏 clap applause|🙌 raised hands praise|👐 open hands|🤲 palms up|💪 muscle strong|🦾 mechanical arm|🖕 middle finger|✍️ writing|🙈 see no evil|🙉 hear no evil|🙊 speak no evil|👀 eyes watching|👁️ eye|🧠 brain|🫡 salute|🫶 heart hands|🫂 hug people|🙋 raising hand|🙆 ok gesture|🙅 no gesture|🤷 shrug|🤦 facepalm|💁 info desk|🧑‍💻 technologist trader|👨‍💼 office worker|👩‍💼 office worker woman|🧑‍🏫 teacher|🥷 ninja|🦸 hero|🧙 mage|🏃 running|🚶 walking|💃 dance|🕺 dancing')},
  { id: 'hearts', label: 'Hearts', icon: '❤️', items: G('❤️ red heart love|🧡 orange heart|💛 yellow heart|💚 green heart|💙 blue heart|💜 purple heart|🖤 black heart|🤍 white heart|🤎 brown heart|💔 broken heart|❣️ heart exclamation|💕 two hearts|💞 revolving hearts|💓 beating heart|💗 growing heart|💖 sparkling heart|💘 heart arrow|💝 heart gift|💟 heart decoration|❤️‍🔥 heart on fire|✨ sparkles|⭐ star|🌟 glowing star|💫 dizzy star|⚡ lightning|💥 boom|💯 hundred perfect|💢 anger|💦 sweat drops|💨 dash|🎉 party popper|🎊 confetti|🎁 gift|🎈 balloon|🏅 medal')},
  { id: 'animals', label: 'Animals', icon: '🦁', items: G('🐶 dog|🐱 cat|🐭 mouse|🐹 hamster|🐰 rabbit|🦊 fox|🐻 bear|🐼 panda|🐨 koala|🐯 tiger|🦁 lion|🐮 cow|🐷 pig|🐸 frog|🐵 monkey|🦍 gorilla|🐔 chicken|🐧 penguin|🐦 bird|🦅 eagle|🦉 owl|🦄 unicorn|🐝 bee|🦋 butterfly|🐢 turtle|🐍 snake|🐲 dragon|🐳 whale|🐬 dolphin|🦈 shark|🐙 octopus|🦀 crab|🐘 elephant|🦏 rhino|🦒 giraffe|🐎 horse|🐺 wolf|🐗 boar|🦌 deer|🐊 crocodile|🐅 tiger|🐆 leopard|🦓 zebra|🐃 buffalo bull|🐂 ox bull|🌵 cactus|🌴 palm|🌲 tree|🌹 rose|🌻 sunflower|🍀 clover luck|🌈 rainbow|☀️ sun|🌙 moon|🌊 wave|🔥 fire')},
  { id: 'food', label: 'Food', icon: '🍔', items: G('🍎 apple|🍌 banana|🍉 watermelon|🍇 grapes|🍓 strawberry|🍒 cherries|🍑 peach|🥭 mango|🍍 pineapple|🥥 coconut|🥑 avocado|🍅 tomato|🥕 carrot|🌽 corn|🥔 potato|🍞 bread|🧀 cheese|🥚 egg|🍳 cooking|🥞 pancakes|🥓 bacon|🍗 chicken leg|🍖 meat|🍔 burger|🍟 fries|🍕 pizza|🌭 hot dog|🌮 taco|🌯 burrito|🥗 salad|🍝 pasta|🍜 noodles|🍣 sushi|🍛 curry|🍚 rice|🍦 ice cream|🍩 donut|🍪 cookie|🎂 cake|🍫 chocolate|🍿 popcorn|☕ coffee|🍵 tea|🥤 drink|🍺 beer|🍷 wine|🥂 cheers|🍾 champagne|🧃 juice|💧 water')},
  { id: 'activity', label: 'Activity', icon: '⚽', items: G('⚽ football soccer|🏀 basketball|🏈 american football|⚾ baseball|🎾 tennis|🏐 volleyball|🏉 rugby|🎱 pool|🏓 ping pong|🥊 boxing|🥋 martial arts|⛳ golf|🏋️ weights gym|🚴 cycling|🏊 swimming|🧗 climbing|🎮 gaming|🕹️ joystick|🎲 dice|♟️ chess|🎯 darts target|🎰 slots|🎵 music|🎧 headphones|🎤 microphone|🎸 guitar|🎬 movie|📺 tv|📷 camera|🎨 art')},
  { id: 'travel', label: 'Travel', icon: '✈️', items: G('🚗 car|🚕 taxi|🚌 bus|🏎️ race car|🚓 police|🚑 ambulance|🚀 rocket|✈️ airplane|🛫 takeoff|🚁 helicopter|🚢 ship|⛵ sailboat|🚂 train|🚲 bike|🏠 house home|🏢 office building|🏙️ city|🏝️ island|🏔️ mountain|🌋 volcano|🗼 tower|🗽 liberty|🕌 mosque|⛪ church|🌅 sunrise|🌃 night city|🌍 earth africa|🌎 earth americas|🌏 earth asia|🧭 compass|🗺️ map|⛽ fuel')},
  { id: 'objects', label: 'Objects', icon: '💡', items: G('📱 phone|💻 laptop|🖥️ desktop|⌨️ keyboard|🖱️ mouse|🔋 battery|🔌 plug|💡 idea bulb|🔦 flashlight|📡 antenna|📚 books|📖 book|📰 news|🗞️ newspaper|✏️ pencil|🖊️ pen|📎 clip|📏 ruler|✂️ scissors|🔑 key|🔒 lock|🔓 unlock|🛡️ shield|⚙️ gear settings|🔧 wrench|🔨 hammer|🧰 toolbox|⚓ anchor|🧲 magnet|💊 pill|🩺 stethoscope|🕰️ clock|⌚ watch|📦 package|📮 mailbox|✉️ envelope mail|📧 email|📢 loudspeaker|📣 megaphone|🔊 speaker loud|🔕 muted bell|🏷️ tag|🪪 id card|🧮 abacus calculator|🗑️ trash')},
  { id: 'symbols', label: 'Symbols', icon: '✔️', items: G('✔️ check|✅ check green|❌ cross|❎ cross box|➕ plus|➖ minus|➗ divide|✖️ multiply|❓ question|❗ exclamation|‼️ double exclamation|⁉️ interrobang|💲 dollar sign|♻️ recycle|🔁 repeat|🔄 refresh|⬆️ up arrow|⬇️ down arrow|⬅️ left arrow|➡️ right arrow|↗️ up right|↘️ down right|🔼 up button|🔽 down button|⏫ fast up|⏬ fast down|▶️ play|⏸️ pause|⏹️ stop|🔴 red circle|🟠 orange circle|🟡 yellow circle|🟢 green circle|🔵 blue circle|🟣 purple circle|⚫ black circle|⚪ white circle|🔺 red triangle up|🔻 red triangle down|🆕 new|🆗 ok|🆒 cool|🔝 top|💤 zzz|🔰 beginner|🚫 prohibited|⛔ no entry|🔞 adults only|©️ copyright|™️ trademark')},
];

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🔥', '😮', '🙏'];
export const AVATAR_EMOJI = ['🐂', '🐻', '🦁', '🐯', '🦅', '🐺', '🦊', '🐼', '🐲', '🦄', '🚀', '💎', '👑', '🔥', '⚡', '🎯', '💰', '📈', '🧠', '🥷', '🤖', '👻', '😎', '🤠'];

const FLAT: { e: string; n: string }[] = EMOJI_GROUPS.flatMap((g) =>
  g.items.map((it) => { const i = it.indexOf(' '); return { e: i < 0 ? it : it.slice(0, i), n: i < 0 ? '' : it.slice(i + 1).toLowerCase() }; }));

export function searchEmoji(q: string): string[] {
  const t = q.trim().toLowerCase();
  if (t === '') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of FLAT) { if (x.n.includes(t) && !seen.has(x.e)) { seen.add(x.e); out.push(x.e); } }
  return out.slice(0, 80);
}

const RK = 'yk.emoji.recent.v1';
export function recentEmoji(): string[] {
  try {
    const raw = localStorage.getItem(RK);
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 24) : [];
  } catch { return []; }
}
export function rememberEmoji(e: string): void {
  try { localStorage.setItem(RK, JSON.stringify([e, ...recentEmoji().filter((x) => x !== e)].slice(0, 24))); } catch { /* ignore */ }
}
// yk-eof
