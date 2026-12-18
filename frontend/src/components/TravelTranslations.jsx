import { createContext, useContext, useEffect, useState } from 'react';
import { API_BASE } from '../services/api';

const rows = [
  "en|All guides|Destinations|Archive|All categories|All regions|Featured guide|Read guide|Browse guides|Latest dispatches|View more|Explore by state|International destinations|Festivals and culture",
  "hi|सभी गाइड|गंतव्य|संग्रह|सभी श्रेणियाँ|सभी क्षेत्र|विशेष गाइड|गाइड पढ़ें|गाइड देखें|नवीनतम लेख|और देखें|राज्य के अनुसार खोजें|अंतरराष्ट्रीय गंतव्य|त्योहार और संस्कृति",
  "gu|બધી માર્ગદર્શિકાઓ|સ્થળો|સંગ્રહ|બધી શ્રેણીઓ|બધા પ્રદેશો|ખાસ માર્ગદર્શિકા|માર્ગદર્શિકા વાંચો|માર્ગદર્શિકાઓ જુઓ|તાજેતરના લેખો|વધુ જુઓ|રાજ્ય પ્રમાણે શોધો|આંતરરાષ્ટ્રીય સ્થળો|તહેવારો અને સંસ્કૃતિ",
  "mr|सर्व मार्गदर्शिका|ठिकाणे|संग्रह|सर्व श्रेणी|सर्व प्रदेश|विशेष मार्गदर्शिका|मार्गदर्शिका वाचा|मार्गदर्शिका पाहा|नवीन लेख|आणखी पाहा|राज्यानुसार शोधा|आंतरराष्ट्रीय ठिकाणे|सण आणि संस्कृती",
  "bn|সব গাইড|গন্তব্য|সংগ্রহ|সব বিভাগ|সব অঞ্চল|বিশেষ গাইড|গাইড পড়ুন|গাইড দেখুন|সাম্প্রতিক লেখা|আরও দেখুন|রাজ্য অনুযায়ী খুঁজুন|আন্তর্জাতিক গন্তব্য|উৎসব ও সংস্কৃতি",
  "ta|அனைத்து வழிகாட்டிகள்|இடங்கள்|தொகுப்பு|அனைத்து வகைகள்|அனைத்து பகுதிகள்|சிறப்பு வழிகாட்டி|படிக்கவும்|வழிகாட்டிகள்|புதிய கட்டுரைகள்|மேலும் காண்க|மாநில வாரியாகத் தேடுக|வெளிநாட்டு இடங்கள்|விழாக்களும் பண்பாடும்",
  "te|అన్ని గైడ్‌లు|గమ్యస్థానాలు|సేకరణ|అన్ని వర్గాలు|అన్ని ప్రాంతాలు|ప్రత్యేక గైడ్|చదవండి|గైడ్‌లు చూడండి|తాజా కథనాలు|మరిన్ని|రాష్ట్రాల వారీగా|విదేశీ గమ్యస్థానాలు|పండుగలు మరియు సంస్కృతి",
  "kn|ಎಲ್ಲಾ ಮಾರ್ಗದರ್ಶಿಗಳು|ಸ್ಥಳಗಳು|ಸಂಗ್ರಹ|ಎಲ್ಲಾ ವಿಭಾಗಗಳು|ಎಲ್ಲಾ ಪ್ರದೇಶಗಳು|ವಿಶೇಷ ಮಾರ್ಗದರ್ಶಿ|ಓದಿ|ಮಾರ್ಗದರ್ಶಿಗಳು|ಹೊಸ ಲೇಖನಗಳು|ಇನ್ನಷ್ಟು|ರಾಜ್ಯವಾರು ಹುಡುಕಿ|ವಿದೇಶಿ ತಾಣಗಳು|ಹಬ್ಬಗಳು ಮತ್ತು ಸಂಸ್ಕೃತಿ",
  "ml|എല്ലാ ഗൈഡുകളും|സ്ഥലങ്ങൾ|ശേഖരം|എല്ലാ വിഭാഗങ്ങളും|എല്ലാ മേഖലകളും|പ്രത്യേക ഗൈഡ്|വായിക്കുക|ഗൈഡുകൾ കാണുക|പുതിയ ലേഖനങ്ങൾ|കൂടുതൽ|സംസ്ഥാനങ്ങൾ|വിദേശ സ്ഥലങ്ങൾ|ഉത്സവങ്ങളും സംസ്കാരവും",
  "pa|ਸਾਰੀਆਂ ਗਾਈਡਾਂ|ਥਾਵਾਂ|ਸੰਗ੍ਰਹਿ|ਸਾਰੀਆਂ ਸ਼੍ਰੇਣੀਆਂ|ਸਾਰੇ ਖੇਤਰ|ਖ਼ਾਸ ਗਾਈਡ|ਗਾਈਡ ਪੜ੍ਹੋ|ਗਾਈਡਾਂ ਵੇਖੋ|ਨਵੇਂ ਲੇਖ|ਹੋਰ ਵੇਖੋ|ਰਾਜ ਅਨੁਸਾਰ ਲੱਭੋ|ਵਿਦੇਸ਼ੀ ਥਾਵਾਂ|ਤਿਉਹਾਰ ਅਤੇ ਸੱਭਿਆਚਾਰ",
  "ur|تمام رہنما|مقامات|ذخیرہ|تمام زمرے|تمام علاقے|خاص رہنما|پڑھیں|رہنما دیکھیں|تازہ مضامین|مزید دیکھیں|ریاست کے لحاظ سے|بین الاقوامی مقامات|تہوار اور ثقافت",
  "es|Todas las guías|Destinos|Archivo|Categorías|Regiones|Guía destacada|Leer guía|Ver guías|Últimos artículos|Ver más|Explorar por estado|Destinos internacionales|Fiestas y cultura",
  "fr|Tous les guides|Destinations|Archives|Catégories|Régions|Guide à la une|Lire le guide|Voir les guides|Derniers articles|Voir plus|Explorer par État|Destinations internationales|Fêtes et culture",
  "de|Alle Reiseführer|Reiseziele|Archiv|Alle Kategorien|Alle Regionen|Reisetipp|Lesen|Reiseführer|Neue Beiträge|Mehr anzeigen|Nach Bundesstaat|Internationale Reiseziele|Feste und Kultur",
  "ar|كل الأدلة|الوجهات|الأرشيف|كل الفئات|كل المناطق|دليل مميز|اقرأ الدليل|تصفح الأدلة|أحدث المقالات|عرض المزيد|حسب الولاية|وجهات دولية|المهرجانات والثقافة"
];
const labels = Object.fromEntries(rows.map(row => {
  const [code, all, destinations, archive, categories, regions, featured, read, browse, latest, more, states, international, festivals] = row.split('|');
  return [code,{ all, destinations, archive, categories, regions, featured, read, browse, latest, more, states, international, festivals }];
}));
export const Language = createContext('en');
export const useLabels = () => labels[useContext(Language)] ?? labels.en;

export async function requestGuide(id, language, signal, preview = false) {
  const url = API_BASE + '/travel/articles/' + id + '/translation/' + language + (preview ? '?preview=true' : '');
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {method:'POST', signal});
    if (res.status === 409 && attempt < 5) {
      await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)));
      continue;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.title) throw new Error(typeof data.detail === 'string' ? data.detail : 'Translation unavailable.');
    return data;
  }
}

// Load saved previews first. Only visible, uncached cards can spend character quota.
export function usePreviews(items, viewKey = '') {
  const language = useContext(Language);
  const [cache, setCache] = useState(null);
  const [retry, setRetry] = useState(0);
  const ids = items.map(item => item.articleId).filter(Boolean).join(',');
  useEffect(() => {
    if (!ids || language === 'en') return;
    const ctrl = new AbortController();
    const { signal } = ctrl;
    const visible = new Set();
    const cards = {};
    let busy = false;
    let stopped = false;
    let ready = false;
    const update = (error = '') => {
      if (!signal.aborted) setCache({ language, ids, cards:{...cards}, error, busy });
    };
    async function drain() {
      if (busy || stopped || !ready) return;
      busy = true;
      try {
        while (!signal.aborted) {
          const id = Array.from(visible, el => el.dataset.guide).find(key => !cards[key]);
          if (!id) break;
          update();
          cards[id] = await requestGuide(id, language, signal, true);
        }
        busy = false;
        update();
      } catch (err) {
        stopped = true;
        busy = false;
        update(err.message);
      }
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      drain();
    });
    document.querySelectorAll('main [data-guide]').forEach(el => observer.observe(el));
    fetch(API_BASE + '/travel/translations/' + language + '?ids=' + encodeURIComponent(ids), { signal, cache:'no-store' })
      .then(res => res.ok ? res.json() : {})
      .then(saved => {
        Object.assign(cards, saved);
        ready = true;
        update();
        drain();
      }).catch(() => update('Could not load saved translations.'));
    return () => { ctrl.abort(); observer.disconnect(); };
  }, [language, ids, viewKey, retry]);
  const current = language !== 'en' && cache?.language === language && cache.ids === ids ? cache : null;
  const localize = a => current?.cards[a.articleId] ? {...a,...current.cards[a.articleId]} : a;
  const status = current?.error ? (
    <p role="alert" className="wt-container py-3 text-sm">{current.error} Showing available translations. <button className="underline" onClick={()=>setRetry(n=>n+1)}>Retry</button></p>
  ) : current?.busy ? <p role="status" className="sr-only">Translating guides...</p> : null;
  return {localize, status};
}
