/* eticaret-taksit-tablosu — ürün sayfasında banka × taksit tablosu (19 Kas 2026, parite #41 · görev webyapar/20261118-111537-rnzc).
   Ticimax / İdeaSoft ürün sayfası «Taksit seçenekleri» paritesi. Fiyat SUNUCUDA sayfa (page) kaydından okunur (page.price, R15);
   fiyat yoksa ya da ürün sayfası değilse blok basılmaz.
   desing.bankalar: [{ ad, renk?, oranlar: { "1": 0, "3": 3.69, ... } }] — oran = vade farkı yüzdesi (toplam = fiyat × (1 + oran/100)).
   desing.taksitler: "1,2,3,6,9,12" (gösterilen taksit sayıları; bankada oranı olmayan taksit satırı basılmaz).
   desing.minTaksit: taksit başına en düşük tutar (0 = sınırsız; altında kalan taksit satırı basılmaz — bankaların alt sınırı).
   Metinler lang.json (@installment-*@, D18); banka adı düz metin ya da dil sözlüğü; para birimi desing.para (ezber yok).
   Tutarlar bilgi amaçlıdır — kesin tutar ödeme adımında (PSP) hesaplanır; not @installment-note@ ile her zaman basılır. */
const pick = (v) => {
  if (v == null) return "";
  if (typeof v !== "object") return String(v);
  if (typeof wmPickLang === "function") { try { return wmPickLang(v, json.lang) || ""; } catch (e) { /* alt satır */ } }
  return String(v[json.lang] ?? Object.values(v)[0] ?? "");
};
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/* renk yalnız güvenli CSS değeri (#hex · var(--x) · rgb()/hsl()/color-mix()) — style özniteliğine kaçış dışı içerik girmesin */
const renkGuvenli = (v) => {
  const s = String(v ?? "").trim();
  return /^(#[0-9a-f]{3,8}|var\(--[a-z0-9-]+(,\s*#[0-9a-f]{3,8})?\)|(rgb|rgba|hsl|hsla|color-mix)\([a-z0-9#%.,\s()-]+\))$/i.test(s) ? s : "";
};
const des = json.desing || {};
const sayfa = typeof page !== "undefined" && page && typeof page === "object" ? page : {};
const fiyat = Number(sayfa.price) || 0;
const para = pick(des.para).trim();
const minTaksit = Math.max(0, Number(des.minTaksit) || 0);

/* sayılar sayfa diliyle biçimlenir (D18: dil ezberi yok); Intl yoksa sabit 2 hane */
let bicim = null;
try { bicim = new Intl.NumberFormat(`${json.lang || "tr"}-u-nu-latn`, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); } catch (e) { bicim = null; }
const tutar = (n) => {
  const s = bicim ? bicim.format(n) : n.toFixed(2);
  return para ? `<bdi dir="ltr">${esc(s)}</bdi> ${esc(para)}` : `<bdi dir="ltr">${esc(s)}</bdi>`;
};

const taksitler = String(des.taksitler ?? "1,2,3,6,9,12").split(/[\s,;]+/)
  .map((x) => parseInt(x, 10)).filter((n) => n >= 1 && n <= 36)
  .filter((n, i, a) => a.indexOf(n) === i).sort((a, b) => a - b);

const bankalar = (Array.isArray(des.bankalar) ? des.bankalar : []).map((b) => {
  if (!b || typeof b !== "object") return null;
  const ad = pick(b.ad).trim();
  const oranlar = b.oranlar && typeof b.oranlar === "object" ? b.oranlar : {};
  const satirlar = taksitler.map((n) => {
    const o = Number(oranlar[String(n)]);
    if (!isFinite(o) || o < 0 || o > 300) return null;
    const toplam = Math.round(fiyat * (1 + o / 100) * 100) / 100;
    const aylik = Math.round((toplam / n) * 100) / 100;
    if (n > 1 && minTaksit > 0 && aylik < minTaksit) return null;
    return { n, aylik, toplam, oran: o };
  }).filter(Boolean);
  return ad && satirlar.length ? { ad, renk: renkGuvenli(b.renk), satirlar } : null;
}).filter(Boolean);

const goster = fiyat > 0 && bankalar.length > 0;
const baslik = pick(des.baslik).trim();

const kartlar = bankalar.map((b, i) => {
  const govde = b.satirlar.map((s) =>
    `<tr${s.oran === 0 ? ' class="modulex-ett-faizsiz"' : ""}><th scope="row">${s.n === 1 ? "@installment-single@" : `<bdi dir="ltr">${s.n}</bdi>`}</th>`
    + `<td>${tutar(s.aylik)}</td><td>${tutar(s.toplam)}</td></tr>`).join("");
  return `<article class="modulex-ett-kart" style="--ett-sira:${i}${b.renk ? `;--ett-banka:${b.renk}` : ""}">`
    + `<h3 class="modulex-ett-banka">${esc(b.ad)}</h3>`
    + `<table class="modulex-ett-tablo"><thead><tr><th scope="col">@installment-count@</th><th scope="col">@installment-monthly@</th><th scope="col">@installment-total@</th></tr></thead>`
    + `<tbody>${govde}</tbody></table></article>`;
}).join("");

html = html
  .replaceAll("{{ettbaslik}}", () => (baslik ? esc(baslik) : "@installment-title@"))
  .replaceAll("{{ettfiyat}}", () => tutar(fiyat))
  .replaceAll("{{ettkartlar}}", () => kartlar);
/* ürün sayfası değil / fiyat yok / geçerli banka satırı yok → blok basılmaz */
if (!goster) html = "";
