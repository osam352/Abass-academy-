// ملف بيانات امتحانات نصف العام — أكاديمية عباس
// مبني من الورقة الأصلية حرفيًا (انظر build_pdf.py / grade4.json / grade2.json)

export type ExamItem = {
  kind: 'item';
  id: string;
  num: string;
  qkind: 'mcq' | 'tf' | 'fill' | 'essay';
  text: string;
  points: number;
  model: string;
  manual: boolean;
  options?: string[];
  correct?: number | null;
  accept?: string[];
};

export type ExamBlock =
  | ExamItem
  | { kind: 'passage'; text: string }
  | { kind: 'poem'; lines: string[][] }
  | { kind: 'stem'; text: string }
  | { kind: 'divider'; text: string }
  | { kind: 'note'; text: string };

export type ExamSection = { title: string; hint: string; blocks: ExamBlock[] };

export type Exam = {
  slug: string;
  title: string;
  grade: string;
  subject: string;
  year: string;
  time: string;
  sections: ExamSection[];
  itemCount: number;
  autoCount: number;
  autoMarks: number;
  manualCount: number;
  manualMarks: number;
  totalMarks: number;
};

export const exams: Record<'grade4' | 'grade2', Exam> = {
  grade4: {
    slug: "grade4",
    title: "امتحان نصف العام",
    grade: "الصف الرابع الابتدائي",
    subject: "اللغة العربية",
    year: "2026 / 2027",
    time: "ساعتان ونصف",
    sections: [
      {
        title: "ثانياً: التعبير",
        hint: "اكتب رسالة شخصية إلى صديقك تدعوه فيها لحضور حفل عيد ميلادك العاشر. (عدد الكلمات من 70 إلى 100 كلمة).",
        blocks: [
          {
            kind: "item",
            id: "grade4-q1",
            num: "",
            qkind: "essay",
            text: "صديقي العزيز: ......................",
            points: 6,
            model: "رسالة شخصية تامة: تحية وبداية، دعوة واضحة لحضور حفل عيد الميلاد العاشر، ذكر الزمان والمكان، خاتمة وتوقيع باسم صديقك، في حدود 70 إلى 100 كلمة، بلغة سليمة.",
            manual: true
          }
        ]
      },
      {
        title: "ثالثاً: القراءة — السؤال الأول: من درس: من أنا؟",
        hint: "اقرأ ثم أجب:",
        blocks: [
          {
            kind: "passage",
            text: "اسمي فَضِيلة تَوْفِيق، وُلدْتُ في الْقَاهِرَةِ عَامَ 1929 م، وَكَانَ لِي ثَلَاثُ أَخَوَاتٍ وَأَخٌ وَاحِدٌ. عِنْدَمَا كُنْتُ صَغِيرَةً، كُنْتُ أُحِبُّ الْحِكَايَاتِ كَثِيرًا، وَكُنْتُ أَجْمَعُ أَطْفَالَ الْجِيرَانِ؛ لِأَحْكِيَ لَهُمُ الْقِصَصَ الْمُمْتِعَةَ. كَبِرْتُ وَالْتَحَقْتُ بِكُلِّيَّةِ الْحُقُوقِ، لَكِنِّي اكْتَشَفْتُ أَنَّ حُلْمِي الْحَقِيقِيَّ هُوَ أَنْ أَكُونَ مُذِيعَةً فِي الْإِذَاعَةِ الْمِصْرِيَّةِ. هَلْ تَعْتَقِدُونَ أَنَّ تَحْقِيقَ الْعِلْمِ كَانَ سَهْلًا؟ بِالطَّبْعِ لَا فَقَدِ اجْتَهَدْتُ، وَتَعَلَّمْتُ كَيْفَ أَتَحَدَّثُ بِصَوْتٍ وَاضِحٍ وَجَمِيلٍ."
          },
          {
            kind: "stem",
            text: "أ) أكمل:"
          },
          {
            kind: "item",
            id: "grade4-q2",
            num: "١-",
            qkind: "fill",
            text: "مرادف: التحقتُ بـ ............",
            points: 1,
            model: "انتسبتُ إلى / انضممتُ إلى",
            manual: false,
            accept: ["انتسبت إلى", "انضممت إلى", "التحقت", "دخلت"]
          },
          {
            kind: "item",
            id: "grade4-q3",
            num: "٢-",
            qkind: "fill",
            text: "مضاد: أجمع ............",
            points: 1,
            model: "أُفرِّق / أُشتِّت",
            manual: false,
            accept: ["أفرق", "افرق", "أشتت", "اشتت", "أبدد"]
          },
          {
            kind: "item",
            id: "grade4-q4",
            num: "٣-",
            qkind: "fill",
            text: "مفرد: الأطفال ............",
            points: 1,
            model: "الطفل",
            manual: false,
            accept: ["الطفل", "طفل"]
          },
          {
            kind: "item",
            id: "grade4-q5",
            num: "ب)",
            qkind: "essay",
            text: "ماذا تعلمت من نص «من أنا»؟",
            points: 2,
            model: "أن النجاح لا يأتي بسهولة، وأن الحلم الحقيقي يتحقق بالاجتهاد والمثابرة والثقة بالنفس.",
            manual: true
          },
          {
            kind: "stem",
            text: "ج) ضع علامة «صح» أو علامة (خطأ):"
          },
          {
            kind: "item",
            id: "grade4-q6",
            num: "١-",
            qkind: "tf",
            text: "كان للأبلة فضيلة أخ واحد.",
            points: 1,
            model: "صح",
            manual: false,
            options: ["صح", "خطأ"],
            correct: 0
          },
          {
            kind: "item",
            id: "grade4-q7",
            num: "٢-",
            qkind: "tf",
            text: "كانت الأبلة فضيلة تحلم أن تكون معلمة.",
            points: 1,
            model: "خطأ",
            manual: false,
            options: ["صح", "خطأ"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade4-q8",
            num: "د)",
            qkind: "essay",
            text: "ماذا تعلمت الأبلة فضيلة لتكون مذيعة؟",
            points: 2,
            model: "تعلمت أن تتحدث بصوت واضح وجميل، بعد اجتهادها.",
            manual: true
          }
        ]
      },
      {
        title: "ثالثاً: القراءة — السؤال الثاني: من درس «أفعال صغيرة ونتائج كبيرة»",
        hint: "اقرأ ثم أجب:",
        blocks: [
          {
            kind: "passage",
            text: "«الصَّيْفُ الْقَادِمُ سَيَكُونُ حَارًّا جِدًّا» هَكَذَا بَدَأَ أَبِي حَدِيثَهُ بَيْنَمَا كُنَّا نَجْلِسُ عَلَى مَائِدَةِ الطَّعَامِ أَمْسِ. قَالَتْ أُمِّي: «نَعَمْ، مِثْلَ الصَّيْفِ الْمَاضِي، كَانَ الْحَرُّ شَدِيدًا»، ثُمَّ قَالَ أَيُّ شَيْءٍ جَعَلَنِي أُفَكِّرُ كَثِيرًا: «الْحَرَارَةُ الْمُرْتَفِعَةُ سَبَبُهَا التَّلَوُّثُ، وَيَجِبُ عَلَيْنَا جَمِيعًا التَّعَاوُنُ لِحَلِّ هَذِهِ الْمُشْكِلَةِ، وَأَنْتَ يَا زَيْدُ تَسْتَطِيعُ الْمُسَاعَدَةَ فِي تَقْلِيلِ هَذَا التَّلَوُّثِ»."
          },
          {
            kind: "stem",
            text: "استخرج من الفقرة ما يأتي:"
          },
          {
            kind: "item",
            id: "grade4-q9",
            num: "١-",
            qkind: "fill",
            text: "مرادف (كلامه) ............",
            points: 1,
            model: "حديثه",
            manual: false,
            accept: ["حديثه", "حديث"]
          },
          {
            kind: "item",
            id: "grade4-q10",
            num: "٢-",
            qkind: "fill",
            text: "مضاد (باردًا) ............",
            points: 1,
            model: "حارًّا",
            manual: false,
            accept: ["حارا", "حارًّا", "حار"]
          },
          {
            kind: "item",
            id: "grade4-q11",
            num: "٣-",
            qkind: "fill",
            text: "مفرد (أسباب) ............",
            points: 1,
            model: "سبب",
            manual: false,
            accept: ["سبب"]
          }
        ]
      },
      {
        title: "ثالثاً: القراءة — تابع (أسئلة بلا عنوان درس في الأصل)",
        hint: "أ- أكمل:",
        blocks: [
          {
            kind: "item",
            id: "grade4-q12",
            num: "١-",
            qkind: "fill",
            text: "معنى: ترشيد الاستهلاك ............",
            points: 1,
            model: "الاستخدام المعتدل وعدم الإسراف في الموارد",
            manual: false,
            accept: ["الاستخدام المعتدل", "عدم الإسراف", "ترشيد الاستخدام"]
          },
          {
            kind: "item",
            id: "grade4-q13",
            num: "٢-",
            qkind: "fill",
            text: "جمع: أمر ............",
            points: 1,
            model: "أوامر",
            manual: false,
            accept: ["أوامر", "اوامر"]
          },
          {
            kind: "item",
            id: "grade4-q14",
            num: "٣-",
            qkind: "fill",
            text: "مضاد: بسيط ............",
            points: 1,
            model: "صعب / معقّد",
            manual: false,
            accept: ["صعب", "معقد", "معقّد"]
          },
          {
            kind: "item",
            id: "grade4-q15",
            num: "ب)",
            qkind: "essay",
            text: "كيف يمكننا ترشيد استهلاك المياه؟",
            points: 2,
            model: "بإغلاق الصنبور عند عدم الحاجة، واستخدام كوب صغير عند غسل الأسنان، وإصلاح أي تسريب، وعدم ترك المياه تضيع بلا فائدة.",
            manual: true
          },
          {
            kind: "item",
            id: "grade4-q16",
            num: "ج)",
            qkind: "essay",
            text: "ماذا تفعل لجمع معلومات عن موضوع يشغلك؟",
            points: 2,
            model: "أقرأ في الكتب والمصادر، وأسأل المتخصصين، وأبحث في المواقع الموثوقة، ثم أنظم ما جمعته.",
            manual: true
          },
          {
            kind: "divider",
            text: "من درس «أفعال صغيرة ونتائج كبيرة» اقرأ ثم أجب:"
          },
          {
            kind: "passage",
            text: "«شَعَرْتُ بِدَهْشَةٍ كَبِيرَةٍ، وَقُلْتُ: «أَنَا؟ كَيْفَ يُمْكِنُ لِطِفْلٍ صَغِيرٍ مِثْلِي أَنْ يُسَاعِدَ فِي تَقْلِيلِ التَّلَوُّثِ؟» ابْتَسَمَتْ أُخْتِي الْكُبْرَى، وَقَالَتْ: «بِالطَّبْعِ يُمْكِنُكَ يَا زَيْدُ، حَتَّى الْأَفْعَالُ الصَّغِيرَةُ الَّتِي تَقُومُ بِهَا يُمْكِنُ أَنْ تُحْدِثَ فَرْقًا كَبِيرًا». رَغِبْتُ فِي مَعْرِفَةِ الْمَزِيدِ؛ فَقَرَّرْتُ أَنْ أَبْحَثَ وَأَعْرِفَ الْكَثِيرَ عَنْ هَذَا الْمَوْضُوعِ»."
          },
          {
            kind: "stem",
            text: "اختر الإجابة الصحيحة مما بين القوسين:"
          },
          {
            kind: "item",
            id: "grade4-q17",
            num: "١-",
            qkind: "mcq",
            text: "معنى (رغبتُ في):",
            points: 1,
            model: "أردتُ",
            manual: false,
            options: ["عرفتُ", "وجدتُ", "أردتُ", "اكتشفتُ"],
            correct: 2
          },
          {
            kind: "item",
            id: "grade4-q18",
            num: "٢-",
            qkind: "mcq",
            text: "جمع (فَرَق):",
            points: 1,
            model: "فروق",
            manual: false,
            options: ["فرق", "فروق", "متفرقون", "جميع ما سبق"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade4-q19",
            num: "◄",
            qkind: "fill",
            text: "أكمل: قرّر زيد أن ............ ليعرف المزيد عن موضوع التلوث.",
            points: 1,
            model: "يبحث ويقرأ في مصادر كثيرة",
            manual: false,
            accept: ["يبحث", "أن يبحث", "يبحث ويقرأ", "يقرأ"]
          }
        ]
      },
      {
        title: "ثالثاً: القراءة — تابع (تكملة درس «أفعال صغيرة ونتائج كبيرة»)",
        hint: "اقرأ ثم أجب:",
        blocks: [
          {
            kind: "passage",
            text: "«رَغِبْتُ فِي مَعْرِفَةِ الْمَزِيدِ؛ فَقَرَّرْتُ أَنْ أَبْحَثَ وَأَعْرِفَ الْكَثِيرَ عَنْ هَذَا الْمَوْضُوعِ، وَبَعْدَ الْقِرَاءَةِ فِي مَصَادِرَ كَثِيرَةٍ، اكْتَشَفْتُ أَنَّنِي بِالْفِعْلِ يُكِنُنِي أَنْ أَكُونَ جُزْءًا مِنْ حَلِّ مُشْكِلَاتٍ كَبِيرَةٍ فِي بَيْتِي، حَتَّى وَأَنَا مَا زِلْتُ فِي الصَّفِّ الرَّابِعِ. لَقَدْ وَجَدْتُ الْأَمْرَ بَسِيطًا جِدًّا، يُكِنُنِي (مَثَلًا) إِطْفَاءُ الْأَنْوَارِ عِنْدَمَا أَتْرُكُ الْغُرْفَةَ، وَأَلَّا أَتْرُكَ الْمِيَاهَ تَضِيعُ بِلَا فَائِدَةٍ فِي أَثْنَاءِ غَسْلِ أَسْنَانِي أَوِ الِاسْتِحْمَامِ، وَأَنْ أَسْتَخْدِمَ كُوبًا صَغِيرًا عِنْدَ غَسْلِ أَسْنَانِي لِتَرْشِيدِ اسْتِهْلَاكِ الْمَاءِ»."
          },
          {
            kind: "stem",
            text: "اختر الإجابة الصحيحة مما بين القوسين:"
          },
          {
            kind: "item",
            id: "grade4-q20",
            num: "١-",
            qkind: "mcq",
            text: "دار الحوار بين الأسرة",
            points: 1,
            model: "على مائدة الطعام",
            manual: false,
            options: ["في المكتبة", "على مائدة الطعام", "في السيارة", "في النادي"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade4-q21",
            num: "٢-",
            qkind: "mcq",
            text: "اقترح الأب لحل مشكلة التلوث",
            points: 1,
            model: "تعاون الجميع",
            manual: false,
            options: ["تقديم شكوى", "تجاهل المشكلة", "مراسلة المسؤولين", "تعاون الجميع"],
            correct: 3
          },
          {
            kind: "item",
            id: "grade4-q22",
            num: "◄",
            qkind: "fill",
            text: "أكمل: طلب الأب من زيد ............",
            points: 1,
            model: "أن يساعد في تقليل التلوث",
            manual: false,
            accept: ["المساعدة في تقليل التلوث", "أن يساعد في تقليل التلوث", "المساعدة في تقليل هذا التلوث", "يساعد في تقليل التلوث"]
          },
          {
            kind: "item",
            id: "grade4-q23",
            num: "◄",
            qkind: "essay",
            text: "أجب: ما سبب الحرارة المرتفعة؟",
            points: 2,
            model: "سببها التلوث.",
            manual: true
          }
        ]
      },
      {
        title: "رابعاً: النص الشعري «اسلمي يا مصر»",
        hint: "اقرأ ثم أجب:",
        blocks: [
          {
            kind: "poem",
            lines: [
              ["اسْلَمِي يَا مِصْرُ إِنِّي الْفِدَا", "ذِي يَدِي إِنْ مَدَّتِ الدُّنْيَا يَدَا"],
              ["أَبَدًا لَنْ تَسْتَكِينِي أَبَدًا", "إِنِّي أَرْجُو مَعَ الْيَوْمِ غَدَا"],
              ["وَمَعِي قَلْبِي وَعَزْمِي لِلْجِهَادِ", "وَلَقَلْبِي أَنْتِ بَعْدَ الدِّينِ دِينْ"]
            ]
          },
          {
            kind: "stem",
            text: "أ- اختر الإجابة الصحيحة:"
          },
          {
            kind: "item",
            id: "grade4-q24",
            num: "١-",
            qkind: "mcq",
            text: "معنى كلمة «الفدا»:",
            points: 1,
            model: "التضحية",
            manual: false,
            options: ["التضحية", "المقاومة", "السلام"],
            correct: 0
          },
          {
            kind: "item",
            id: "grade4-q25",
            num: "٢-",
            qkind: "mcq",
            text: "كلمة «تستكينى» تعني:",
            points: 1,
            model: "تخضعي",
            manual: false,
            options: ["تتراجعي", "تخضعي", "تهدئي"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade4-q26",
            num: "ب-",
            qkind: "essay",
            text: "ما الفكرة الرئيسة للأبيات؟",
            points: 2,
            model: "اعتزاز الشاعر بمصر واستعداده للتضحية والفداء من أجلها، ومكانتها في قلبه بعد الدين.",
            manual: true
          },
          {
            kind: "item",
            id: "grade4-q27",
            num: "ج-",
            qkind: "essay",
            text: "وضح الجمال في قول الشاعر (اسلمي يا مصر)",
            points: 2,
            model: "أسلوب أمر ونداء يدل على الدعاء لمصر بالسلامة، وفيه تشخيص لمصر وتعبير عن حب الشاعر لها واستعداده للفداء.",
            manual: true
          }
        ]
      },
      {
        title: "رابعاً: النص الشعري — تابع",
        hint: "ب- اقرأ البيتين التاليين ثم أجب:",
        blocks: [
          {
            kind: "poem",
            lines: [
              ["وَمَعِي قَلْبِي وَعَزْمِي لِلْجِهَادِ", "وَلَقَلْبِي أَنْتِ بَعْدَ الدِّينِ دِينْ"],
              ["لَكِ يَا مِصْرُ السَّلَامَةْ", "وَسَلَامًا يَا بِلَادِي"]
            ]
          },
          {
            kind: "stem",
            text: "◄ اختر الإجابة الصحيحة مما بين القوسين:"
          },
          {
            kind: "item",
            id: "grade4-q28",
            num: "١-",
            qkind: "mcq",
            text: "معنى (عَزْمِي):",
            points: 1,
            model: "قُوَّتِي",
            manual: false,
            options: ["عَقْلِي", "مَالِي", "عُمْرِي", "قُوَّتِي"],
            correct: 3
          },
          {
            kind: "item",
            id: "grade4-q29",
            num: "٢-",
            qkind: "mcq",
            text: "مُضَادُّ (سَلَامًا):",
            points: 1,
            model: "حَرْبًا",
            manual: false,
            options: ["هَزِيمَةً", "ضَعْفًا", "حَرْبًا", "مَرَضًا"],
            correct: 2
          },
          {
            kind: "item",
            id: "grade4-q30",
            num: "٣-",
            qkind: "mcq",
            text: "جَمْعُ (الدِّين):",
            points: 1,
            model: "الْأَدْيَان",
            manual: false,
            options: ["الدُّيُون", "الدَّوَاوِين", "الْأَدْيَان", "الْأَدْنُون"],
            correct: 2
          },
          {
            kind: "stem",
            text: "◄ أكمل:"
          },
          {
            kind: "item",
            id: "grade4-q31",
            num: "١-",
            qkind: "fill",
            text: "يدعو الشَّاعِرُ لِمِصْرَ ............",
            points: 1,
            model: "بالسلامة والأمن",
            manual: false,
            accept: ["بالسلامة", "بالسلامة والأمان", "بالسلامة والأمن", "بالأمن والسلامة"]
          },
          {
            kind: "item",
            id: "grade4-q32",
            num: "٢-",
            qkind: "fill",
            text: "«وَلَقَلْبِي أَنْتِ بَعْدَ الدِّينِ دِينْ» تعبيرٌ يدلُّ على ............",
            points: 1,
            model: "مكانة مصر العظيمة في قلب الشاعر",
            manual: false,
            accept: ["مكانة مصر في قلبه", "حب مصر", "مكانة مصر العظيمة في قلب الشاعر", "أن مصر في قلبه بعد الدين"]
          },
          {
            kind: "item",
            id: "grade4-q33",
            num: "◄",
            qkind: "essay",
            text: "أجب: كَيْفَ سَيُدَافِعُ الشَّاعِرُ عَنْ مِصْرَ لَوْ تَعَرَّضَتْ لِلْخَطَرِ؟",
            points: 2,
            model: "سيدافع عنها بقلبه وعزمه للجهاد، ويفديها بيده ونفسه.",
            manual: true
          }
        ]
      },
      {
        title: "خامسًا: النحو والتراكيب",
        hint: "تخير الصواب مما بين القوسين:",
        blocks: [
          {
            kind: "passage",
            text: "«المصريون معتزون بوطنهم مصر، وهم مخلصون في العمل من أجله، ومصر موطن القيم والأخلاق الفاضلة، ويعيش أهله في أمن ود، وأنت تجد كل شيء في مصر عزيزًا، تجد الشهامة والكرامة والرجولة»."
          },
          {
            kind: "item",
            id: "grade4-q34",
            num: "١-",
            qkind: "fill",
            text: "أكمل: كلمة «معتزون» تعرب:",
            points: 1,
            model: "خبر مرفوع وعلامة رفعه الواو",
            manual: false,
            accept: ["خبر مرفوع", "خبر مرفوع وعلامة رفعه الواو", "خبر مرفوع بالواو"]
          },
          {
            kind: "item",
            id: "grade4-q35",
            num: "٢-",
            qkind: "fill",
            text: "كلمة (مصر) تعرب:",
            points: 1,
            model: "عطف بيان مجرور وعلامة جره الفتحة نيابة عن الكسرة؛ لأنه ممنوع من الصرف (في: بوطنهم مصر). ويصح: بدل مجرور بالفتحة.",
            manual: false,
            accept: ["عطف بيان مجرور", "عطف بيان", "عطف بيان مجرور بالفتحة", "بدل مجرور", "بدل مجرور بالفتحة", "مجرور بالفتحة", "اسم مجرور بالفتحة"]
          },
          {
            kind: "item",
            id: "grade4-q36",
            num: "٣-",
            qkind: "fill",
            text: "استخرج من العبارة: ضميرًا منفصلًا، وبيّن نوعه:",
            points: 1,
            model: "هم (في: وهم مخلصون) أو أنت (في: وأنت تجد) — ضمير رفع منفصل",
            manual: false,
            accept: ["هم", "أنت", "انت", "هم ضمير رفع منفصل", "أنت ضمير رفع منفصل"]
          },
          {
            kind: "item",
            id: "grade4-q37",
            num: "٤-",
            qkind: "fill",
            text: "ما علامة الاسم في جملة (تعاون التلاميذ)؟",
            points: 1,
            model: "الضمة",
            manual: false,
            accept: ["الضمة", "ضمة", "الضمة (علامة رفع الفاعل)"]
          },
          {
            kind: "item",
            id: "grade4-q38",
            num: "٥-",
            qkind: "essay",
            text: "استخدم مثنى كلمة (المعلم) في جملة بحيث تكون مبتدأ:",
            points: 2,
            model: "المعلمان مجتهدان. (المعلمان: مبتدأ مرفوع بالألف)",
            manual: true
          },
          {
            kind: "item",
            id: "grade4-q39",
            num: "٦-",
            qkind: "fill",
            text: "الصدق والإخلاص ............ جميلتان. (أكمل بمثنى مناسب)",
            points: 1,
            model: "صفتان",
            manual: false,
            accept: ["صفتان", "خصلتان"]
          },
          {
            kind: "item",
            id: "grade4-q40",
            num: "٧-",
            qkind: "fill",
            text: "هما رسمتان رائعتان. (حول من المثنى إلى المفرد):",
            points: 1,
            model: "هي رسمة رائعة.",
            manual: false,
            accept: ["هي رسمة رائعة", "هي رسمة رائعة."]
          },
          {
            kind: "item",
            id: "grade4-q41",
            num: "٨-",
            qkind: "fill",
            text: "(المتميزون) جمع مؤنث سالم. (صوب الخطأ):",
            points: 1,
            model: "المتميزات",
            manual: false,
            accept: ["المتميزات"]
          }
        ]
      },
      {
        title: "سادسًا: (القواعد الإملائية) صوّب الكلمة التي تحتها خط",
        hint: "صوّب الكلمة التي تحتها خط:",
        blocks: [
          {
            kind: "item",
            id: "grade4-q42",
            num: "١-",
            qkind: "fill",
            text: "بلمثابرة يحقق الأبطال الفوز.",
            points: 1,
            model: "بالمثابرة",
            manual: false,
            accept: ["بالمثابرة", "بالمثابرة."]
          },
          {
            kind: "item",
            id: "grade4-q43",
            num: "٢-",
            qkind: "fill",
            text: "تحقيق الأحلام يحتاج لالتخطيط الجيد.",
            points: 1,
            model: "للتخطيط",
            manual: false,
            accept: ["للتخطيط"]
          },
          {
            kind: "item",
            id: "grade4-q44",
            num: "٣-",
            qkind: "fill",
            text: "انطلق الرياضي كليرق في السباق.",
            points: 1,
            model: "كالبريق",
            manual: false,
            accept: ["كالبريق"]
          }
        ]
      },
      {
        title: "القراءة المتحررة (أولًا) — من نص: رسالة الشجرة العجوز",
        hint: "اقرأ الفقرة التالية:",
        blocks: [
          {
            kind: "passage",
            text: "رأى الأطفال الأوراق، وفهموا مغزى رسالة الشجرة، وعزموا على أن يحافظوا على البيئة، فبدأوا بتنظيف الحديقة، وريّ الشجرة ورعايتها، وكتبوا لافتات تقول: «لا ترموا القمامة هنا»."
          },
          {
            kind: "stem",
            text: "استخرج من الفقرة:"
          },
          {
            kind: "item",
            id: "grade4-q45",
            num: "١-",
            qkind: "fill",
            text: "معنى (مقصد) ............",
            points: 1,
            model: "مغزى / هدف / معنى",
            manual: false,
            accept: ["مغزى", "هدف", "معنى", "المعنى"]
          },
          {
            kind: "item",
            id: "grade4-q46",
            num: "٢-",
            qkind: "fill",
            text: "جمع (اللافتة) ............",
            points: 1,
            model: "اللافتات",
            manual: false,
            accept: ["اللافتات", "لافتات"]
          },
          {
            kind: "stem",
            text: "أكمل:"
          },
          {
            kind: "item",
            id: "grade4-q47",
            num: "١-",
            qkind: "fill",
            text: "قرّر الأطفال المحافظة على البيئة بعدما فهموا ............",
            points: 1,
            model: "مغزى رسالة الشجرة",
            manual: false,
            accept: ["مغزى رسالة الشجرة", "رسالة الشجرة", "مغزى الرسالة"]
          },
          {
            kind: "item",
            id: "grade4-q48",
            num: "٢-",
            qkind: "fill",
            text: "كتب الأطفال لافتات تحث الناس على ............",
            points: 1,
            model: "المحافظة على البيئة وعدم رمي القمامة",
            manual: false,
            accept: ["المحافظة على البيئة", "عدم رمي القمامة", "المحافظة على البيئة وعدم رمي القمامة"]
          },
          {
            kind: "item",
            id: "grade4-q49",
            num: "◄",
            qkind: "essay",
            text: "أجب: لماذا بدأ الأطفال بتنظيف الحديقة قبل ري الشجرة؟",
            points: 2,
            model: "لأنهم أرادوا إزالة القمامة والأوراق المتراكمة أولًا، ثم ري الشجرة بعد أن أصبحت الحديقة نظيفة.",
            manual: true
          },
          {
            kind: "divider",
            text: "ثانياً: «من نص (فكر قليلًا.. تربح كثيرًا)» — اقرأ الفقرة التالية:"
          },
          {
            kind: "passage",
            text: "إن معظم الأخطاء التي نقع فيها تحدث بسبب أننا لا نتحكم في انفعالاتنا حين نكون مندفعين، والاندفاع يعني أن تتصرف قبل أن تفكر، وقد يكون هذا مفيدًا أحيانًا مثل: إنقاذ شخص في خطر، لكن في كثير من الأحيان الاندفاع يجعلنا نندم؛ لأننا لم نمنح عقولنا وقتًا للتفكير."
          },
          {
            kind: "stem",
            text: "استخرج من الفقرة:"
          },
          {
            kind: "item",
            id: "grade4-q50",
            num: "١-",
            qkind: "fill",
            text: "معنى (نعطي) ............",
            points: 1,
            model: "نمنح",
            manual: false,
            accept: ["نمنح"]
          },
          {
            kind: "item",
            id: "grade4-q51",
            num: "٢-",
            qkind: "fill",
            text: "جمع (الحين) ............",
            points: 1,
            model: "الأحيان",
            manual: false,
            accept: ["الأحيان", "الاحيان"]
          },
          {
            kind: "stem",
            text: "أكمل:"
          },
          {
            kind: "item",
            id: "grade4-q52",
            num: "-",
            qkind: "fill",
            text: "الاندفاع هو ............",
            points: 1,
            model: "أن تتصرف قبل أن تفكر",
            manual: false,
            accept: ["أن تتصرف قبل أن تفكر", "التصرف قبل التفكير", "ان تتصرف قبل ان تفكر"]
          },
          {
            kind: "stem",
            text: "أجب:"
          },
          {
            kind: "item",
            id: "grade4-q53",
            num: "١-",
            qkind: "essay",
            text: "أحيانًا قد يكون الاندفاع مفيدًا. هات مثالًا على ذلك:",
            points: 2,
            model: "إنقاذ شخص في خطر.",
            manual: true
          },
          {
            kind: "item",
            id: "grade4-q54",
            num: "٢-",
            qkind: "essay",
            text: "ما سبب معظم الأخطاء التي نقع فيها؟",
            points: 2,
            model: "لأننا لا نتحكم في انفعالاتنا حين نكون مندفعين، ولا نمنح عقولنا وقتًا للتفكير.",
            manual: true
          }
        ]
      },
      {
        title: "القراءة المتحررة (أولًا) — من نص: فكر قليلًا.. تربح كثيرًا",
        hint: "اقرأ الفقرة التالية ثم أجب:",
        blocks: [
          {
            kind: "passage",
            text: "تخيّل: لو أن لديك جهازًا سحريًا للتحكم عن بُعد، وهذا الجهاز يمكنك استخدامه؛ لإيقاف نفسك في أي لحظة تشعر فيها أنك توشك أن تفعل شيئًا دون تفكير، هل تعلم أن هذا الجهاز السحري موجود بالفعل داخل عقلك؟! إن معظم الأخطاء التي نقع فيها تحدث بسبب أننا لا نتحكم في انفعالاتنا حين نكون مندفعين، والاندفاع يعني أن تتصرف قبل أن تفكر، وقد يكون هذا مفيدًا أحيانًا (مثل إنقاذ شخص في خطر)، لكن في كثير من الأحيان الاندفاع يجعلنا نندم؛ لأننا لم نمنح عقولنا وقتًا للتفكير."
          },
          {
            kind: "stem",
            text: "اختر الإجابة الصحيحة مما بين القوسين:"
          },
          {
            kind: "item",
            id: "grade4-q55",
            num: "١-",
            qkind: "mcq",
            text: "معنى (توشك):",
            points: 1,
            model: "تقترب",
            manual: false,
            options: ["تبتعد", "تقترب", "تنسى", "تأخذ"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade4-q56",
            num: "٢-",
            qkind: "mcq",
            text: "مفرد (أخطاء):",
            points: 1,
            model: "خطأ",
            manual: false,
            options: ["خطوة", "خاطئ", "خطأ", "خط"],
            correct: 2
          },
          {
            kind: "item",
            id: "grade4-q57",
            num: "٣-",
            qkind: "mcq",
            text: "معنى (الأحيان):",
            points: 1,
            model: "الأوقات",
            manual: false,
            options: ["الأماكن", "الأفعال", "الأوقات", "المواقف"],
            correct: 2
          },
          {
            kind: "stem",
            text: "أكمل العبارات التالية:"
          },
          {
            kind: "item",
            id: "grade4-q58",
            num: "١-",
            qkind: "fill",
            text: "وظيفة الجهاز السحري هي إيقاف النفس قبل فعل شيء دون ............",
            points: 1,
            model: "تفكير",
            manual: false,
            accept: ["تفكير", "التفكير"]
          },
          {
            kind: "item",
            id: "grade4-q59",
            num: "٢-",
            qkind: "fill",
            text: "هذا الجهاز السحري موجود ............",
            points: 1,
            model: "داخل عقلك",
            manual: false,
            accept: ["داخل عقلك", "في عقلك", "داخل العقل"]
          },
          {
            kind: "item",
            id: "grade4-q60",
            num: "٣-",
            qkind: "fill",
            text: "الاندفاع معناه أن ............",
            points: 1,
            model: "تتصرف قبل أن تفكر",
            manual: false,
            accept: ["تتصرف قبل أن تفكر", "التصرف قبل التفكير"]
          },
          {
            kind: "item",
            id: "grade4-q61",
            num: "٤-",
            qkind: "fill",
            text: "الاندفاع يجعلنا نشعر بـ ............",
            points: 1,
            model: "الندم",
            manual: false,
            accept: ["الندم", "ندم"]
          },
          {
            kind: "stem",
            text: "أجب عما يلي:"
          },
          {
            kind: "item",
            id: "grade4-q62",
            num: "١-",
            qkind: "essay",
            text: "لماذا وصف الكاتب الجهاز بأنه (سحري)؟",
            points: 2,
            model: "لأنه يوقف الإنسان قبل أن يفعل شيئًا دون تفكير، فيحميه من الأخطاء كأنه جهاز سحري.",
            manual: true
          },
          {
            kind: "item",
            id: "grade4-q63",
            num: "٢-",
            qkind: "essay",
            text: "متى يكون الاندفاع مفيدًا؟",
            points: 2,
            model: "عندما يكون في موقف خطر، مثل إنقاذ شخص في خطر.",
            manual: true
          }
        ]
      }
    ],
    itemCount: 63,
    autoCount: 48,
    autoMarks: 48,
    manualCount: 15,
    manualMarks: 34,
    totalMarks: 82
  },
  grade2: {
    slug: "grade2",
    title: "امتحان الفصل الدراسي الأول (نصف العام)",
    grade: "الصف الثاني الابتدائي",
    subject: "لغة عربية",
    year: "2026 / 2027",
    time: "ساعة ونصف",
    sections: [
      {
        title: "أولاً: الاستماع",
        hint: "استمع إلى النص من المعلم ثم أجب.",
        blocks: [
          {
            kind: "stem",
            text: "(أ) ضع علامة (✓) أمام العبارات الصحيحة وعلامة (✗) أمام العبارات غير الصحيحة:"
          },
          {
            kind: "item",
            id: "grade2-q1",
            num: "١)",
            qkind: "tf",
            text: "عندما انتهت لين من ترتيب غرفتها شعرت بالتعب.",
            points: 1,
            model: "خطأ",
            manual: false,
            options: ["صح", "خطأ"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade2-q2",
            num: "٢)",
            qkind: "tf",
            text: "قالت لين: النظام يجعلك أفضل.",
            points: 1,
            model: "صح",
            manual: false,
            options: ["صح", "خطأ"],
            correct: 0
          },
          {
            kind: "item",
            id: "grade2-q3",
            num: "(ب)",
            qkind: "fill",
            text: "أكمل بكلمة مناسبة: كانت نور تمارس بعض التمرينات ............",
            points: 1,
            model: "الرياضية",
            manual: false,
            accept: ["الرياضية", "رياضية", "الصباحية"]
          }
        ]
      },
      {
        title: "ثانيًا: الإملاء",
        hint: "",
        blocks: [
          {
            kind: "stem",
            text: "(أ) تخير الإجابة الصحيحة:"
          },
          {
            kind: "item",
            id: "grade2-q4",
            num: "١)",
            qkind: "mcq",
            text: "اشتريت ............ جديدًا.",
            points: 1,
            model: "قلمًا",
            manual: false,
            options: ["قلمان", "قلمن", "قلمًا"],
            correct: 2
          },
          {
            kind: "item",
            id: "grade2-q5",
            num: "٢)",
            qkind: "mcq",
            text: "أزرع ............ في الحديقة.",
            points: 1,
            model: "الزهور",
            manual: false,
            options: ["الذهور", "الزهور", "الظهور"],
            correct: 1
          },
          {
            kind: "stem",
            text: "(ب) اكتب ما يُملى عليك:"
          },
          {
            kind: "item",
            id: "grade2-q6",
            num: "",
            qkind: "essay",
            text: "",
            points: 2,
            model: "تُقيَّم من إملاء المعلم: صحة رسم الحروف، والتاء المربوطة، والهمزات، وعلامات الترقيم.",
            manual: true
          }
        ]
      },
      {
        title: "ثالثًا: الوعي الصوتي",
        hint: "",
        blocks: [
          {
            kind: "stem",
            text: "(أ) ادمج الأصوات لتكون كلمة:"
          },
          {
            kind: "item",
            id: "grade2-q7",
            num: "١)",
            qkind: "fill",
            text: "م / ك / ز : ............",
            points: 1,
            model: "غير واضح في الأصل — يحتاج مراجعة المعلم",
            manual: true,
            accept: []
          },
          {
            kind: "item",
            id: "grade2-q8",
            num: "٢)",
            qkind: "fill",
            text: "ب / ق / ر / ة : ............",
            points: 1,
            model: "بقرة",
            manual: false,
            accept: ["بقرة"]
          },
          {
            kind: "stem",
            text: "(ب) حلل إلى مقاطع:"
          },
          {
            kind: "item",
            id: "grade2-q9",
            num: "١)",
            qkind: "fill",
            text: "الأطعمة : .... / .... / .... / ....",
            points: 1,
            model: "الْ / أَطْ / عِ / مَة",
            manual: false,
            accept: ["ال / أط / ع / مة", "الأط/ع/مة/ال"]
          },
          {
            kind: "item",
            id: "grade2-q10",
            num: "٢)",
            qkind: "fill",
            text: "لاعب : .... / ....",
            points: 1,
            model: "لا / عب",
            manual: false,
            accept: ["لا / عب", "لا/عب"]
          }
        ]
      },
      {
        title: "رابعًا: القراءة — من درس (أسناني قوية)",
        hint: "اقرأ ثم أجب:",
        blocks: [
          {
            kind: "passage",
            text: "(ظهرت فرشاة أسنان ضخمة وقالت له: هذه سوسة الأسنان، لا تخف، سوف أحميك منها!)"
          },
          {
            kind: "stem",
            text: "(١) هات من الفقرة:"
          },
          {
            kind: "item",
            id: "grade2-q11",
            num: "-",
            qkind: "fill",
            text: "كلمة مضادها (ضعيلة): ............",
            points: 1,
            model: "ضخمة",
            manual: false,
            accept: ["ضخمة"]
          },
          {
            kind: "item",
            id: "grade2-q12",
            num: "-",
            qkind: "fill",
            text: "كلمة مفردها (سن): ............",
            points: 1,
            model: "أسنان",
            manual: false,
            accept: ["أسنان", "اسنان"]
          },
          {
            kind: "item",
            id: "grade2-q13",
            num: "(٢)",
            qkind: "essay",
            text: "ماذا ظهر لأشرف؟",
            points: 1,
            model: "ظهرت فرشاة أسنان ضخمة.",
            manual: true
          },
          {
            kind: "item",
            id: "grade2-q14",
            num: "(٣)",
            qkind: "mcq",
            text: "اختر الإجابة الصحيحة مما بين القوسين: قالت له: سوف أحميك من ............",
            points: 1,
            model: "سوسة الأسنان",
            manual: false,
            options: ["سوسة الأسنان", "الغذاء الصحي"],
            correct: 0
          }
        ]
      },
      {
        title: "خامسًا: الأناشيد — من نشيد «البطل الصغير»",
        hint: "اقرأ ثم أجب:",
        blocks: [
          {
            kind: "poem",
            lines: [
              ["ينظف المكان", "يرتب الأسنان"],
              ["طعامه صحي", "وجسمه قوي"],
              ["البطل الصغير", "حياته سعيدة"]
            ]
          },
          {
            kind: "item",
            id: "grade2-q15",
            num: "(١)",
            qkind: "fill",
            text: "هات من النشيد: كلمة مضادها (ضعيف): ............ ، معنى (مفيد للصحة): ............",
            points: 2,
            model: "قوي — صحي",
            manual: false,
            accept: ["قوي / صحي", "قوي وصحي"]
          },
          {
            kind: "item",
            id: "grade2-q16",
            num: "(٢)",
            qkind: "fill",
            text: "هات كلمتين لهما نفس النهاية: ............ و ............",
            points: 1,
            model: "المكان — الأسنان (أو: صحي — قوي)",
            manual: false,
            accept: ["المكان والأسنان", "صحي وقوي", "المكان / الأسنان"]
          },
          {
            kind: "item",
            id: "grade2-q17",
            num: "(٣)",
            qkind: "mcq",
            text: "يتحدث النشيد عن ............",
            points: 1,
            model: "البطل الصغير",
            manual: false,
            options: ["البطل الصغير", "قراءة القصص", "يوم الإجازة"],
            correct: 0
          }
        ]
      },
      {
        title: "سادسًا: الأساليب",
        hint: "اختر الإجابة الصحيحة مما بين القوسين:",
        blocks: [
          {
            kind: "item",
            id: "grade2-q18",
            num: "(١)",
            qkind: "mcq",
            text: "............ لاعبان مخلصان.",
            points: 1,
            model: "هذان",
            manual: false,
            options: ["هذا", "هذان", "هؤلاء"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade2-q19",
            num: "(٢)",
            qkind: "mcq",
            text: "............ قمر ساطع.",
            points: 1,
            model: "ذلك",
            manual: false,
            options: ["ذلك", "تلك"],
            correct: 0
          },
          {
            kind: "item",
            id: "grade2-q20",
            num: "(٣)",
            qkind: "mcq",
            text: "............ طائرة سريعة.",
            points: 1,
            model: "تلك",
            manual: false,
            options: ["ذلك", "تلك"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade2-q21",
            num: "(٤)",
            qkind: "mcq",
            text: "نجلس ............ الكرسي.",
            points: 1,
            model: "فوق",
            manual: false,
            options: ["بين", "فوق", "إلى"],
            correct: 1
          },
          {
            kind: "item",
            id: "grade2-q22",
            num: "(٥)",
            qkind: "mcq",
            text: "............ إلى النادي يا أمل.",
            points: 1,
            model: "اذهبي",
            manual: false,
            options: ["اذهب", "اذهبي"],
            correct: 1
          }
        ]
      },
      {
        title: "سابعًا: الخط",
        hint: "اكتب ما يلي بخط جميل:",
        blocks: [
          {
            kind: "note",
            text: "مِصْرُ بَلَدُ الْأَمْنِ وَالْأَمَانِ."
          },
          {
            kind: "item",
            id: "grade2-q23",
            num: "",
            qkind: "essay",
            text: "",
            points: 2,
            model: "يُقيَّم الخط على: صحة رسم الحروف، واستقامة السطر، والمسافات بين الكلمات.",
            manual: true
          }
        ]
      },
      {
        title: "ثامنًا: الكتابة",
        hint: "أكمل (السويس — سبع — القراءة — الرسم)",
        blocks: [
          {
            kind: "item",
            id: "grade2-q24",
            num: "",
            qkind: "fill",
            text: "أنا نوران عمري ............ سنوات، أسكن في مدينة ............ ، أحب ............ و ............ .",
            points: 4,
            model: "سبع — السويس — القراءة — الرسم",
            manual: false,
            accept: ["سبع السويس القراءة الرسم"]
          }
        ]
      }
    ],
    itemCount: 24,
    autoCount: 20,
    autoMarks: 24,
    manualCount: 4,
    manualMarks: 6,
    totalMarks: 30
  }
};

export function getExam(key: 'grade4' | 'grade2'): Exam {
  return exams[key];
}
