'use client';

import { useMemo, useState } from 'react';

type Entry = { word: string; meaning: string; kind: string; root?: string; synonym?: string; antonym?: string; example: string };
const entries: Entry[] = [
{word:'الأمانة',meaning:'حفظ الحقوق وأداء ما اؤتمن الإنسان عليه.',kind:'اسم',root:'أ م ن',synonym:'الصدق',antonym:'الخيانة',example:'الأمانة خلق كريم.'},
{word:'الشجاعة',meaning:'قوة القلب والثبات عند مواجهة الصعوبات.',kind:'اسم',root:'ش ج ع',synonym:'الإقدام',antonym:'الجبن',example:'أظهر الجندي شجاعة.'},
{word:'التعاون',meaning:'عمل الأشخاص معًا لتحقيق هدف مشترك.',kind:'مصدر',root:'ع و ن',synonym:'التآزر',antonym:'التخاذل',example:'بالتعاون ننجح.'},
{word:'الفضيلة',meaning:'صفة حسنة تدل على حسن الخلق.',kind:'اسم',root:'ف ض ل',synonym:'المكرمة',antonym:'الرذيلة',example:'الصدق من الفضائل.'},
{word:'الوفاء',meaning:'الالتزام بالعهد وعدم نقضه.',kind:'مصدر',root:'و ف ي',synonym:'الإخلاص',antonym:'الغدر',example:'الوفاء بالعهد من صفات النبلاء.'},
{word:'الجهد',meaning:'ما يبذله الإنسان من طاقة وعمل.',kind:'اسم',root:'ج ه د',synonym:'المشقة',example:'بذل الطالب جهدًا كبيرًا.'},
{word:'النجاح',meaning:'تحقيق الهدف والوصول إلى نتيجة طيبة.',kind:'مصدر',root:'ن ج ح',synonym:'التوفيق',antonym:'الفشل',example:'الاجتهاد طريق النجاح.'},
{word:'الإيثار',meaning:'تقديم مصلحة الآخرين على المصلحة الشخصية.',kind:'مصدر',root:'أ ث ر',synonym:'التفضيل',antonym:'الأثرة',example:'الإيثار خلق نبيل.'},
{word:'الازدهار',meaning:'النمو والتقدم والانتعاش.',kind:'مصدر',root:'ز هـ ر',synonym:'الرقي',antonym:'التدهور',example:'بالعلم يتحقق ازدهار الوطن.'},
{word:'البيئة',meaning:'كل ما يحيط بالكائن الحي ويؤثر فيه.',kind:'اسم',example:'نحافظ على نظافة البيئة.'},
{word:'المثابرة',meaning:'الاستمرار في العمل بجد دون يأس.',kind:'اسم',root:'ث ب ر',synonym:'المواظبة',antonym:'الكسل',example:'المثابرة تقود إلى التفوق.'},
{word:'العزيمة',meaning:'قوة الإرادة والإصرار على تحقيق الهدف.',kind:'اسم',root:'ع ز م',synonym:'الإصرار',antonym:'التردد',example:'حقق هدفه بعزيمة قوية.'},
{word:'الكرم',meaning:'حب العطاء والسخاء.',kind:'اسم',root:'ك ر م',synonym:'الجود',antonym:'البخل',example:'الكرم من شيم العرب.'},
{word:'التسامح',meaning:'العفو عن الآخرين واحترام اختلافهم.',kind:'مصدر',root:'س م ح',synonym:'العفو',antonym:'التعصب',example:'التسامح ينشر المحبة.'},
{word:'الوعي',meaning:'الفهم والإدراك لما يحدث حول الإنسان.',kind:'اسم',root:'و ع ي',synonym:'الإدراك',example:'الوعي أساس السلوك السليم.'},
{word:'الاستقامة',meaning:'الالتزام بالحق والسلوك الصحيح.',kind:'اسم',root:'ق و م',synonym:'الصلاح',antonym:'الانحراف',example:'الاستقامة طريق الخير.'},
{word:'الرفق',meaning:'اللين وحسن المعاملة.',kind:'اسم',root:'ر ف ق',synonym:'اللطف',antonym:'العنف',example:'الرفق بالحيوان واجب.'},
{word:'الطموح',meaning:'التطلع إلى تحقيق أهداف عالية.',kind:'اسم',root:'ط م ح',synonym:'التطلع',example:'الطموح يدفع إلى الاجتهاد.'},
{word:'المروءة',meaning:'كمال الخلق وحسن التصرف ومراعاة القيم.',kind:'اسم',example:'المروءة تظهر في المواقف.'},
{word:'الاعتزاز',meaning:'الشعور بالفخر والقيمة.',kind:'مصدر',root:'ع ز ز',synonym:'الفخر',antonym:'المهانة',example:'نعتز بلغتنا العربية.'},
{word:'ينبوع',meaning:'مصدر الماء الذي يخرج من الأرض، ويستعمل مجازًا لمصدر الخير.',kind:'اسم',root:'ن ب ع',synonym:'منبع',example:'العلم ينبوع المعرفة.'},
{word:'غزير',meaning:'كثير ووفير.',kind:'صفة',root:'غ ز ر',synonym:'وفير',antonym:'قليل',example:'هطلت أمطار غزيرة.'},
{word:'شاسع',meaning:'واسع ممتد.',kind:'صفة',root:'ش س ع',synonym:'فسيح',antonym:'ضيق',example:'هذا مكان شاسع.'},
{word:'يزدهر',meaning:'ينمو ويتقدم ويصبح في حال أفضل.',kind:'فعل مضارع',root:'ز هـ ر',synonym:'يتقدم',antonym:'يتدهور',example:'يزدهر المجتمع بالعلم.'},
{word:'يحث',meaning:'يدعو ويشجع على فعل شيء.',kind:'فعل مضارع',root:'ح ث ث',synonym:'يشجع',example:'يحث المعلم طلابه على القراءة.'},
{word:'يتحلى',meaning:'يتصف بصفة حسنة.',kind:'فعل مضارع',root:'ح ل ي',example:'يتحلى الطالب بالأدب.'},
{word:'نبيل',meaning:'شريف كريم الأخلاق.',kind:'صفة',root:'ن ب ل',synonym:'شريف',antonym:'وضيع',example:'هذا عمل نبيل.'},
{word:'راسخ',meaning:'ثابت ومتمكن.',kind:'صفة',root:'ر س خ',synonym:'ثابت',antonym:'متزعزع',example:'له علم راسخ.'},
{word:'يذود',meaning:'يدافع ويحمي.',kind:'فعل مضارع',root:'ذ و د',synonym:'يدافع',example:'يذود المواطن عن وطنه.'},
{word:'الضياء',meaning:'النور والإشراق.',kind:'اسم',root:'ض و ء',synonym:'النور',antonym:'الظلام',example:'الضياء يبدد الظلام.'}
];

export default function ArabicDictionary() {
 const [query,setQuery]=useState('');
 const results=useMemo(()=>{const q=query.trim().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي');if(!q)return [];return entries.filter(e=>[e.word,e.meaning,e.root,e.synonym,e.antonym].filter(Boolean).join(' ').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').includes(q));},[query]);
 return <section dir="rtl" className="mx-auto max-w-4xl space-y-5">
  <header className="rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-6 text-white shadow-lg"><p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY</p><h1 className="mt-2 text-3xl font-black">📖 القاموس العربي</h1><p className="mt-2 leading-7 text-blue-100">ابحث عن الكلمة لتتعرف إلى معناها ونوعها وجذرها ومرادفها ومضادها مع مثال.</p></header>
  <label className="block"><span className="mb-2 block font-bold text-slate-800">اكتب كلمة للبحث</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="مثال: الأمانة، الازدهار، شاسع..." className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-4 text-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>
  {!query.trim()?<div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-600">ابدأ بكتابة كلمة عربية. القاموس الحالي يضم مجموعة كلمات تعليمية، وسيُضاف إليه محتوى معتمد بعد مراجعته.</div>:results.length?<div className="grid gap-3 sm:grid-cols-2">{results.map(item=><article key={item.word} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm"><h2 className="text-xl font-black text-blue-950">{item.word}</h2><p className="mt-3 leading-7">{item.meaning}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-slate-500">نوع الكلمة</dt><dd className="font-bold">{item.kind}</dd></div>{item.root&&<div><dt className="text-slate-500">الجذر</dt><dd className="font-bold">{item.root}</dd></div>}{item.synonym&&<div><dt className="text-slate-500">مرادف</dt><dd className="font-bold">{item.synonym}</dd></div>}{item.antonym&&<div><dt className="text-slate-500">مضاد</dt><dd className="font-bold">{item.antonym}</dd></div>}</dl><p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950"><b>مثال:</b> {item.example}</p></article>)}</div>:<div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 leading-7 text-amber-950">لم نعثر على هذه الكلمة في النسخة الحالية من القاموس. لا نعرض معنى تخمينيًا؛ راجع معلمك أو ابحث عن كلمة أخرى.</div>}
  <p className="text-xs leading-6 text-slate-500">قاموس تعليمي أولي من إعداد عباس أكاديمي. المعاني مختصرة، وقد يتغير معنى الكلمة بحسب سياق النص.</p>
 </section>;
}
