/**
 * Mini-i18n für Brainrot Bossfight. Aktuell EN + DE.
 *
 * Verwendung: `t("menu.play")`. Die aktive Sprache wird über `setLang()` gesetzt
 * (in index.tsx aus dem Spielstand abgeleitet) und beim Render gelesen — da der
 * Spielstand React-State ist, rendert die UI bei Sprachwechsel automatisch neu.
 */
export type Lang = "en" | "de";

/** Geräte-Sprache → unterstützte Sprache (alles ausser "de*" → en). */
export function detectLang(): Lang {
  if (typeof navigator === "undefined") return "en";
  return (navigator.language || "en").toLowerCase().startsWith("de") ? "de" : "en";
}

let current: Lang = "en";
export const setLang = (l: Lang) => { current = l; };
export const getLang = (): Lang => current;

type Entry = { en: string; de: string };
const DICT: Record<string, Entry> = {
  // ── common ─────────────────────────────────────────────────────────────────
  "common.open":      { en: "OPEN →",        de: "ÖFFNEN →" },
  "common.max":       { en: "MAX",           de: "MAX" },
  "common.buy":       { en: "BUY",           de: "KAUFEN" },
  "common.level":     { en: "LV",            de: "LV" },
  "common.owned":     { en: "OWNED",         de: "BESITZT" },
  "common.secure":    { en: "🔒 SECURE",     de: "🔒 SICHER" },

  // ── menu ───────────────────────────────────────────────────────────────────
  "menu.skibidi":     { en: "SKIBIDI SURVIVOR",                de: "SKIBIDI SURVIVOR" },
  "menu.tagline":     { en: "endless chaos · get cooked",      de: "endloses chaos · werd gecookt" },
  "menu.loginTitle":  { en: "LOGIN & SAVE YOUR PROGRESS",      de: "LOGIN & FORTSCHRITT SICHERN" },
  "menu.loginSub":    { en: "appear on the global leaderboard · sync across devices", de: "komm in die globale Bestenliste · geräteübergreifend" },
  "menu.cloudActive": { en: "☁️ Cloud Sync active",            de: "☁️ Cloud Sync aktiv" },
  "menu.logout":      { en: "LOGOUT",                          de: "ABMELDEN" },
  "menu.currentGoon": { en: "CURRENT GOON",                    de: "AKTIVER GOON" },
  "menu.bestRun":     { en: "BEST RUN",                        de: "BESTE RUNDE" },
  "menu.streak":      { en: "🔥 {n}d streak",                  de: "🔥 {n}T Serie" },
  "menu.tapSkin":     { en: "TAP = SKIN",                      de: "TIPP = SKIN" },
  "menu.play":        { en: "PLAY NOW 🔥",                     de: "JETZT SPIELEN 🔥" },
  "menu.wheel":       { en: "Lucky Wheel",                     de: "Glücksrad" },
  "menu.wheelReady":  { en: "Free spin ready! 🔥",             de: "Gratis-Dreh bereit! 🔥" },
  "menu.wheelCd":     { en: "on cooldown…",                    de: "lädt nach…" },
  "menu.daily":       { en: "Daily",                           de: "Täglich" },
  "menu.dailyReady":  { en: "Claim now! 💰",                   de: "Jetzt holen! 💰" },
  "menu.dailyCd":     { en: "tomorrow…",                       de: "morgen…" },
  "menu.diamondShop": { en: "DIAMOND SHOP",                    de: "DIAMANTEN SHOP" },
  "menu.shopTeaser":  { en: "+{bonus} BONUS FREE · +{pct}% VALUE", de: "+{bonus} BONUS GRATIS · +{pct}% WERT" },
  "menu.powerLab":    { en: "POWER-LAB",                       de: "POWER-LABOR" },
  "menu.powerLabSub": { en: "permanent upgrades · spend your 💎", de: "permanente Upgrades · 💎 einsetzen" },
  "menu.runs":        { en: "RUNS {n}",                        de: "RUNDEN {n}" },
  "menu.privacy":     { en: "Privacy",                         de: "Datenschutz" },
  "nav.case":         { en: "Case",   de: "Kiste" },
  "nav.pass":         { en: "Pass",   de: "Pass" },
  "nav.skins":        { en: "Skins",  de: "Skins" },
  "nav.board":        { en: "Board",  de: "Liste" },
  "nav.goals":        { en: "Goals",  de: "Ziele" },
  "nav.lab":          { en: "Lab",    de: "Labor" },
  "nav.hero":         { en: "Hero",   de: "Held" },
  "nav.shop":         { en: "Shop",   de: "Shop" },

  // ── settings ────────────────────────────────────────────────────────────────
  "set.title":        { en: "SETTINGS",        de: "EINSTELLUNGEN" },
  "set.language":     { en: "LANGUAGE",        de: "SPRACHE" },
  "set.sound":        { en: "SOUND",           de: "TON" },
  "set.soundOn":      { en: "🔊 Sound on",     de: "🔊 Ton an" },
  "set.soundOff":     { en: "🔇 Muted",        de: "🔇 Stumm" },
  "set.account":      { en: "ACCOUNT",         de: "KONTO" },
  "set.langAuto":     { en: "Auto-detected from your device", de: "Automatisch nach Gerät erkannt" },
  "set.graphics":     { en: "GRAPHICS",        de: "GRAFIK" },
  "set.perfOn":       { en: "⚡ Performance mode (smoother on weak devices)", de: "⚡ Performance-Modus (flüssiger auf schwachen Geräten)" },
  "set.perfOff":      { en: "✨ High quality",  de: "✨ Hohe Qualität" },

  // ── game over ────────────────────────────────────────────────────────────────
  "go.newBest":       { en: "NEW BEST!",            de: "NEUER REKORD!" },
  "go.cooked":        { en: "YOU GOT COOKED",       de: "DU WURDEST GECOOKT" },
  "go.newBestSub":    { en: "you cooked everyone. flex it. 🔥", de: "du hast alle gecookt. zeig's her. 🔥" },
  "go.cookedSub":     { en: "L + ratio + skibidi + you fell off", de: "L + ratio + skibidi + abgestürzt" },
  "go.score":         { en: "SCORE",               de: "PUNKTE" },
  "go.high":          { en: "HIGH",                de: "REKORD" },
  "go.earned":        { en: "🪙 EARNED",           de: "🪙 VERDIENT" },
  "go.passXp":        { en: "PASS XP",             de: "PASS XP" },
  "go.gemsBosses":    { en: "💎 +{n} gems from bosses", de: "💎 +{n} Gems von Bossen" },
  "go.achUnlocked":   { en: "🏅 ACHIEVEMENT{s} UNLOCKED", de: "🏅 ERFOLG{s} FREIGESCHALTET" },
  "go.drops":         { en: "🎁 LOOT DROPPED",      de: "🎁 LOOT ERBEUTET" },
  "go.leaderboard":   { en: "LEADERBOARD",         de: "BESTENLISTE" },
  "go.rank1":         { en: "🥇 #1 GOAT OF OHIO",  de: "🥇 #1 GOAT VON OHIO" },
  "go.rankN":         { en: "#{n} on the board 🔥", de: "#{n} auf der Liste 🔥" },
  "go.doubleAd":      { en: "📺 FREE DOUBLE COINS (+{n})", de: "📺 GRATIS DOPPELTE COINS (+{n})" },
  "go.doubled":       { en: "✓ COINS DOUBLED",     de: "✓ COINS VERDOPPELT" },
  "go.double":        { en: "💎 DOUBLE COINS (+{n}) · 10", de: "💎 COINS VERDOPPELN (+{n}) · 10" },
  "go.rematch":       { en: "REMATCH 🔥",          de: "REVANCHE 🔥" },
  "go.share":         { en: "📲 SHARE",            de: "📲 TEILEN" },
  "go.shared":        { en: "✓ SHARED",            de: "✓ GETEILT" },
  "go.clip":          { en: "📹 CLIP",             de: "📹 CLIP" },
  "go.toLeaderboard": { en: "🏆 leaderboard",      de: "🏆 bestenliste" },
  "go.backMenu":      { en: "back to menu",        de: "zurück zum Menü" },
  "go.replay":        { en: "📹 INSTANT REPLAY",   de: "📹 SOFORT-REPLAY" },
  "go.replayHint":    { en: "tap to close · post this to tiktok 💀", de: "tippen zum Schließen · ab auf TikTok 💀" },

  // ── how-to ────────────────────────────────────────────────────────────────────
  "ht.title":   { en: "HOW TO COOK",     de: "SO WIRD GECOOKT" },
  "ht.sub":     { en: "survive the brainrot. it gets worse.", de: "überlebe den Brainrot. es wird schlimmer." },
  "ht.move":    { en: "MOVE",        de: "BEWEGEN" },
  "ht.moveH":   { en: "joystick / WASD", de: "Joystick / WASD" },
  "ht.fire":    { en: "AUTO-FIRE",   de: "AUTO-FEUER" },
  "ht.fireH":   { en: "aims for you", de: "zielt für dich" },
  "ht.xp":      { en: "GRAB XP",     de: "XP SAMMELN" },
  "ht.xpH":     { en: "level up · pick upgrades", de: "level auf · wähle Upgrades" },
  "ht.boss":    { en: "SURVIVE BOSSES", de: "BOSSE ÜBERLEBEN" },
  "ht.bossH":   { en: "they hit hard",   de: "die hauen rein" },
  "ht.gear":    { en: "GEAR UP",      de: "AUSRÜSTEN" },
  "ht.gearH":   { en: "collect & upgrade items 🧙", de: "Items sammeln & upgraden 🧙" },
  "ht.cta":     { en: "LET'S COOK 🔥", de: "LOS GEHT'S 🔥" },

  // ── modal headers (tab titles) ───────────────────────────────────────────────
  "tab.shop":         { en: "DIAMONDS",    de: "DIAMANTEN" },
  "tab.gold":         { en: "GOLD",        de: "GOLD" },
  "tab.skins":        { en: "SKINS",       de: "SKINS" },
  "tab.lootbox":      { en: "CASE",        de: "KISTE" },
  "tab.wheel":        { en: "WHEEL",       de: "RAD" },
  "tab.battlepass":   { en: "BATTLE PASS", de: "BATTLE PASS" },
  "tab.daily":        { en: "DAILY",       de: "TÄGLICH" },
  "tab.leaderboard":  { en: "LEADERBOARD", de: "BESTENLISTE" },
  "tab.achievements": { en: "ACHIEVEMENTS",de: "ERFOLGE" },
  "tab.powerups":     { en: "POWER-LAB",   de: "POWER-LABOR" },
  "tab.settings":     { en: "SETTINGS",    de: "EINSTELLUNGEN" },
  "tab.character":    { en: "CHARACTER",   de: "CHARAKTER" },

  // ── character / items ────────────────────────────────────────────────────────
  "char.slots":      { en: "⚔️ EQUIPMENT",     de: "⚔️ AUSRÜSTUNG" },
  "char.empty":      { en: "empty",            de: "leer" },
  "char.inventory":  { en: "🎒 INVENTORY",      de: "🎒 INVENTAR" },
  "char.crates":     { en: "📦 ITEM CRATES",    de: "📦 ITEM-KISTEN" },
  "char.equip":      { en: "EQUIP",            de: "ANLEGEN" },
  "char.equipped":   { en: "✓ ON",             de: "✓ AN" },
  "char.upgrade":    { en: "⬆️ {n}",            de: "⬆️ {n}" },
  "char.sell":       { en: "💰 {n}",            de: "💰 {n}" },
  "char.maxLevel":   { en: "MAX",              de: "MAX" },
  "char.emptyInv":   { en: "No items yet — open a crate below! 📦", de: "Noch keine Items — öffne unten eine Kiste! 📦" },
  "char.changeLook": { en: "🎭 CHANGE LOOK",   de: "🎭 LOOK ÄNDERN" },
  "char.got":        { en: "🎉 Got: {name}!",  de: "🎉 Erhalten: {name}!" },
  "char.gearPower":  { en: "GEAR POWER",       de: "GEAR-POWER" },
  "char.market":     { en: "Trade items with players in the 📈 Market tab", de: "Items mit Spielern im 📈 Markt-Tab handeln" },

  // ── market (P2P trading) ─────────────────────────────────────────────────────
  "tab.market":      { en: "MARKET",          de: "MARKT" },
  "nav.market":      { en: "Market",          de: "Markt" },
  "market.loginReq": { en: "Log in to trade items with other players 📈", de: "Logge dich ein, um Items mit anderen zu handeln 📈" },
  "market.browse":   { en: "🛒 ON SALE",       de: "🛒 IM ANGEBOT" },
  "market.mine":     { en: "📤 YOUR LISTINGS", de: "📤 DEINE ANGEBOTE" },
  "market.sellInv":  { en: "📦 SELL FROM INVENTORY", de: "📦 AUS INVENTAR VERKAUFEN" },
  "market.refresh":  { en: "↻ REFRESH",        de: "↻ NEU LADEN" },
  "market.empty":    { en: "nothing on sale — list an item below 👇", de: "nichts im Angebot — stell unten was ein 👇" },
  "market.noInv":    { en: "no items to sell — open crates in Hero 🧙", de: "keine Items zum Verkauf — öffne Kisten im Helden 🧙" },
  "market.buy":      { en: "BUY",              de: "KAUFEN" },
  "market.cancel":   { en: "PULL",             de: "ZURÜCK" },
  "market.list":     { en: "LIST 🪙{n}",       de: "ANBIETEN 🪙{n}" },
  "market.by":       { en: "by {name}",        de: "von {name}" },
  "market.earned":   { en: "💰 +{n} coins from sales!", de: "💰 +{n} Coins aus Verkäufen!" },
  "market.listed":   { en: "✅ Listed for 🪙{n}", de: "✅ Eingestellt für 🪙{n}" },
  "market.bought":   { en: "🎉 Item bought!",  de: "🎉 Item gekauft!" },
  "market.sold":     { en: "Already sold — refreshed", de: "Schon verkauft — aktualisiert" },
  "market.noCoins":  { en: "Not enough coins", de: "Zu wenig Coins" },
  "market.failed":   { en: "Failed. Try again.", de: "Fehlgeschlagen. Versuch's nochmal." },
  "market.hint":     { en: "Sellers get paid when their item sells — claimed on your next visit.", de: "Verkäufer werden bezahlt, sobald ihr Item verkauft wird — beim nächsten Besuch gutgeschrieben." },
  "modal.hub":        { en: "BRAINROT HUB", de: "BRAINROT HUB" },

  // ── power-lab ─────────────────────────────────────────────────────────────────
  "lab.intro":     { en: "Permanent upgrades — active in EVERY run. The real use for your 💎.", de: "Permanente Upgrades — gelten in JEDER Runde. Die echte Verwendung für deine 💎." },
  "lab.maxed":     { en: "MAXED ✓",       de: "MAX ✓" },
  "lab.buyNext":   { en: "💎 {cost}",      de: "💎 {cost}" },
  "lab.effectNow": { en: "now: {v}",       de: "jetzt: {v}" },
  "lab.boosters":  { en: "⏱️ BOOSTERS · NEXT RUN", de: "⏱️ BOOSTER · NÄCHSTE RUNDE" },
  "lab.boostersHint": { en: "consumed when you start your next run", de: "wird beim Start der nächsten Runde verbraucht" },
  "lab.armed":     { en: "ARMED ✓",        de: "AKTIV ✓" },

  // ── shop / gold ───────────────────────────────────────────────────────────────
  "shop.topup":      { en: "💎 TOP UP DIAMONDS",  de: "💎 DIAMANTEN AUFLADEN" },
  "shop.popular":    { en: "🔥 POPULAR",          de: "🔥 BELIEBT" },
  "shop.grabNow":    { en: "GET IT NOW · {price}", de: "JETZT HOLEN · {price}" },
  "shop.freeBonus":  { en: "+{n} FREE",           de: "+{n} GRATIS" },
  "shop.value":      { en: "+{n}% VALUE",         de: "+{n}% WERT" },
  "shop.basePack":   { en: "base pack",           de: "basis-paket" },
  "shop.premiumTitle": { en: "PREMIUM · 30-DAY PASS", de: "PREMIUM · 30-TAGE-PASS" },
  "shop.premiumActive": { en: "ACTIVE · {n} days left 🎉", de: "AKTIV · noch {n} Tage 🎉" },
  "shop.goPremium":  { en: "GO PREMIUM",          de: "GO PREMIUM" },
  "shop.premiumExtend": { en: "+30 DAYS · 💎 120", de: "+30 TAGE VERLÄNGERN · 💎 120" },
  "shop.premiumUnlock": { en: "UNLOCK 30 DAYS · 💎 120", de: "30 TAGE FREISCHALTEN · 💎 120" },
  "shop.perk1": { en: "DOUBLE coin wins on the Lucky Wheel", de: "DOPPELTE Coin-Gewinne am Glücksrad" },
  "shop.perk2": { en: "Premium track in the Battle Pass (2× loot)", de: "Premium-Track im Battle Pass (2× Loot)" },
  "shop.perk3": { en: "2× gems from every Daily reward", de: "2× Gems bei jeder Daily-Belohnung" },
  "shop.perk4": { en: "Best drops in the game — for 30 days", de: "Beste Drops im ganzen Spiel — 30 Tage lang" },
  "shop.needGold":   { en: "🪙 Need gold? → tap the 🪙 ＋ button in the menu", de: "🪙 Gold brauchst du? → tippe im Menü auf 🪙 ＋" },
  "gold.topup":      { en: "🪙 TOP UP GOLD",      de: "🪙 GOLD AUFLADEN" },
  "gold.gemToGold":  { en: "💎 → 🪙 CONVERT DIAMONDS", de: "💎 → 🪙 DIAMANTEN TAUSCHEN" },
  "gold.goldToGem":  { en: "🪙 → 💎 CONVERT GOLD", de: "🪙 → 💎 GOLD TAUSCHEN" },
  "buy.credited":    { en: "+{n} 💎 credited!{t}", de: "+{n} 💎 gutgeschrieben!{t}" },
  "buy.creditedGold":{ en: "+{n} 🪙 credited!{t}", de: "+{n} 🪙 gutgeschrieben!{t}" },
  "buy.test":        { en: " (test)",            de: " (Test)" },
  "buy.failed":      { en: "Purchase failed. Try again.", de: "Kauf fehlgeschlagen. Versuch es nochmal." },
  "buy.appOnly":     { en: "💳 In-app purchases work in the Play Store app version.", de: "💳 In-App-Käufe funktionieren in der Play-Store-App-Version." },
  "buy.unavailable": { en: "Purchases are only available in the app 📲", de: "Käufe sind nur in der App verfügbar 📲" },

  // ── in-game overlays ─────────────────────────────────────────────────────────
  "game.levelUp":     { en: "LEVEL UP!! 🎉",            de: "LEVEL UP!! 🎉" },
  "game.pickUpgrade": { en: "pick your cursed upgrade", de: "wähl dein verfluchtes Upgrade" },
  "game.oneMore":     { en: "ONE MORE?",                de: "NOCHMAL?" },
  "game.reviveDesc":  { en: "Revive right here with full HP and keep your score, coins & upgrades.", de: "Hier wiederbeleben mit voller HP — Score, Coins & Upgrades bleiben." },
  "game.continue":    { en: "CONTINUE · 💎 {n}",        de: "WEITER · 💎 {n}" },
  "game.noThanks":    { en: "no thanks ({n})",          de: "nein danke ({n})" },
  "game.paused":      { en: "PAUSED",                   de: "PAUSE" },
  "game.soundOff":    { en: "🔇 SOUND OFF",             de: "🔇 TON AUS" },
  "game.soundOn":     { en: "🔊 SOUND ON",              de: "🔊 TON AN" },
  "game.quit":        { en: "🏳️ QUIT RUN",             de: "🏳️ AUFGEBEN" },
  "game.tapResume":   { en: "tap anywhere to resume",   de: "tippe irgendwo zum Fortsetzen" },
  "game.comboKeep":   { en: "KEEP COOKING",             de: "WEITER COOKEN" },
  "game.build":       { en: "YOUR BUILD",               de: "DEIN BUILD" },
  "game.timeGG":      { en: "⏱️ TIME! GG",              de: "⏱️ ZEIT! GG" },
  "game.dodge":       { en: "DODGE",                    de: "AUSWEICH" },
  "game.reroll":      { en: "🎲 REROLL · 💎 {n}",       de: "🎲 NEU WÜRFELN · 💎 {n}" },
  "game.freeRevive":  { en: "😇 FREE REVIVE!",          de: "😇 GRATIS-REVIVE!" },

  // ── auth ──────────────────────────────────────────────────────────────────────
  "auth.account":     { en: "BRAINROT ACCOUNT",  de: "BRAINROT ACCOUNT" },
  "auth.login":       { en: "Log in",            de: "Einloggen" },
  "auth.register":    { en: "Register",          de: "Registrieren" },
  "auth.subtitle":    { en: "Secure your progress 💾 and climb the online leaderboard 🏆", de: "Sichere deinen Fortschritt 💾 und kämpf dich in die Online-Bestenliste 🏆" },
  "auth.username":    { en: "Player name (3-20 chars)", de: "Spielername (3-20 Zeichen)" },
  "auth.email":       { en: "Email",             de: "E-Mail" },
  "auth.password":    { en: "Password (min. 8 chars)", de: "Passwort (min. 8 Zeichen)" },
  "auth.loginBtn":    { en: "LOG IN 🔓",         de: "EINLOGGEN 🔓" },
  "auth.registerBtn": { en: "CREATE ACCOUNT 🚀", de: "ACCOUNT ERSTELLEN 🚀" },
  "auth.toRegister":  { en: "No account yet? Register now", de: "Noch kein Account? Jetzt registrieren" },
  "auth.toLogin":     { en: "Already have an account? Log in", de: "Schon ein Account? Einloggen" },
  "auth.confirmMail": { en: "Account created! Please confirm your email, then log in.", de: "Account erstellt! Bitte E-Mail bestätigen, dann einloggen." },
  "auth.errCreds":    { en: "Wrong email or password.", de: "E-Mail oder Passwort falsch." },
  "auth.errExists":   { en: "This email is already registered. Please log in.", de: "Diese E-Mail ist bereits registriert. Bitte einloggen." },
  "auth.errPass":     { en: "Password too short (min. 8 chars).", de: "Passwort zu kurz (min. 8 Zeichen)." },
  "auth.errEmail":    { en: "Invalid email address.", de: "Ungültige E-Mail-Adresse." },
  "auth.errGeneric":  { en: "Something went wrong.", de: "Etwas ist schiefgelaufen." },
  "auth.errUsernameCheck": { en: "Couldn't check username. Try again.", de: "Konnte Benutzername nicht prüfen. Versuch es nochmal." },
  "auth.errUsernameTaken": { en: "Username already taken.", de: "Benutzername bereits vergeben." },

  // ── daily / quests ────────────────────────────────────────────────────────────
  "daily.title":     { en: "Daily Reward",      de: "Tägliche Belohnung" },
  "daily.streak":    { en: "streak: {n} days 🔥", de: "Serie: {n} Tage 🔥" },
  "daily.claim":     { en: "CLAIM REWARD 🎉",   de: "BELOHNUNG HOLEN 🎉" },
  "daily.comeBack":  { en: "COME BACK TOMORROW",de: "KOMM MORGEN WIEDER" },
  "daily.2xgems":    { en: "👑 2× gems",        de: "👑 2× Gems" },
  "quests.title":    { en: "DAILY QUESTS",      de: "TAGES-QUESTS" },
  "quests.done":     { en: "{n}/{m} DONE",      de: "{n}/{m} FERTIG" },
  "quests.claim":    { en: "CLAIM!",            de: "HOLEN!" },
  "quests.claimed":  { en: "✓ DONE",            de: "✓ FERTIG" },

  // ── battle pass ───────────────────────────────────────────────────────────────
  "bp.premiumTrack": { en: "👑 PREMIUM TRACK · 30 DAYS", de: "👑 PREMIUM-TRACK · 30 TAGE" },
  "bp.premiumLeft":  { en: "active · {n} days left", de: "aktiv · noch {n} Tage" },
  "bp.premiumDesc":  { en: "Better loot + special drop chance", de: "Besseres Loot + Spezial-Drop-Chance" },
  "bp.passXp":       { en: "PASS XP {n}",       de: "PASS XP {n}" },
  "bp.next":         { en: "next: T{lvl} @ {xp}", de: "nächste: T{lvl} @ {xp}" },
  "bp.maxTier":      { en: "MAX TIER 🏆",       de: "MAX-STUFE 🏆" },
  "bp.skin":         { en: "SKIN",              de: "SKIN" },

  // ── leaderboard ───────────────────────────────────────────────────────────────
  "lb.online":       { en: "🌍 ONLINE",         de: "🌍 ONLINE" },
  "lb.local":        { en: "📱 LOCAL",          de: "📱 LOKAL" },
  "lb.globalGoons":  { en: "global top goons 💀", de: "globale Top-Goons 💀" },
  "lb.refresh":      { en: "↻ REFRESH",         de: "↻ NEU LADEN" },
  "lb.loginToAppear":{ en: "LOGIN TO APPEAR HERE", de: "EINLOGGEN UM HIER ZU ERSCHEINEN" },
  "lb.loginSub":     { en: "your highscore is uploaded after login", de: "dein Highscore wird nach Login hochgeladen" },
  "lb.loading":      { en: "loading leaderboard…", de: "lade Bestenliste…" },
  "lb.empty":        { en: "no online scores yet — be the first 🔥", de: "noch keine Online-Scores — sei der/die Erste 🔥" },
  "lb.you":          { en: "(YOU)",             de: "(DU)" },
  "lb.localGoons":   { en: "top 10 cooked goons on this device 💀", de: "Top 10 gecookte Goons auf diesem Gerät 💀" },
  "lb.noRuns":       { en: "no runs yet — go get cooked", de: "noch keine Runden — lass dich cooken" },

  // ── achievements ──────────────────────────────────────────────────────────────
  "ach.progress":    { en: "{n} / {m} unlocked · complete goals to earn 💎", de: "{n} / {m} freigeschaltet · erfülle Ziele für 💎" },

  // ── purchase celebration ──────────────────────────────────────────────────────
  "cel.title":  { en: "LOADED UP!",    de: "AUFGELADEN!" },
  "cel.credited": { en: "diamonds credited 💎", de: "Diamanten gutgeschrieben 💎" },
  "cel.thanks": { en: "thanks for the support — now go cook! 🔥", de: "danke fürs Supporten — jetzt wird gecookt! 🔥" },
  "cel.cta":    { en: "LET'S GO 🎉",   de: "LET'S GO 🎉" },
};

export function t(key: string, vars?: Record<string, string | number>): string {
  const entry = DICT[key];
  let s = entry ? entry[current] : key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, String(vars[k]));
  return s;
}
