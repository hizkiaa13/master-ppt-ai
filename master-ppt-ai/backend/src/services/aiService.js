const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
require("dotenv").config();

const { GoogleGenerativeAI } = require("@google/generative-ai");
const { getEffectiveAiConfig } = require("./aiConfigService");
const {
  getOrderedGeminiModels,
  markModelUnavailable,
  classifyGeminiError,
} = require("../config/aiModels");
const { buildMasterPrompt, buildSingleSlideRetryPrompt } = require("../prompts/masterPrompt");
const { buildRegenerateSlidePrompt } = require("../prompts/regenerateSlidePrompt");
const {
  selectLayout,
  normalizePoints,
  validateConsecutiveLayouts,
  generateLayoutReason,
} = require("../utils/layoutSelector");
const { validateContentRelevance } = require("../utils/contentValidator");
const { validateSlideContent, isDummyText } = require("../utils/slideContentValidator");
const { generateTopicDerivedSubtopics } = require("../utils/topicSubtopicsGenerator");
const {
  FONT_PAIRINGS,
  getRandomPairing,
  isValidFont,
} = require("../utils/textToolkit");
const {
  indonesia,
  english,
  getAllBusinessNames,
  getAllPersonNames,
} = require("../utils/placeholderToolkit");

const TOTAL_GENERATE_BUDGET_MS = 50000;
const PER_ATTEMPT_GENERATE_TIMEOUT_MS = 25000;
const TOTAL_REGEN_BUDGET_MS = 28000;
const PER_ATTEMPT_REGEN_TIMEOUT_MS = 14000;
const TRANSIENT_RETRY_DELAY_MS = 350;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Call Gemini model.generateContent with per-attempt timeout, request budget guard,
 * and structured error classification:
 * - 404/NOT_FOUND -> marks model unavailable for running process and skips immediately
 * - 429 -> skips immediately without marking model dead
 * - 5xx/timeout -> 1 short retry if within budget, then moves to next model
 */
async function callModelWithRetry({
  genAI,
  modelName,
  generationConfig,
  prompt,
  perAttemptTimeoutMs,
  requestDeadlineMs,
  onAttempt,
  modelFactory,
}) {
  const maxTriesForTransient = 2; // 1 initial attempt + 1 short retry on 5xx/timeout

  for (let tryIdx = 1; tryIdx <= maxTriesForTransient; tryIdx++) {
    const remainingMs = requestDeadlineMs - Date.now();
    if (remainingMs < 1500) {
      const budgetErr = new Error("Batas waktu total permintaan AI terlampaui.");
      budgetErr.code = "TOTAL_BUDGET_EXCEEDED";
      throw budgetErr;
    }

    const attemptTimeoutMs = Math.min(perAttemptTimeoutMs, remainingMs);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);
    if (onAttempt) onAttempt();

    try {
      const model = modelFactory
        ? modelFactory(modelName, generationConfig, attemptTimeoutMs)
        : genAI.getGenerativeModel({ model: modelName, generationConfig }, { timeout: attemptTimeoutMs });

      const result = await model.generateContent(prompt, {
        timeout: attemptTimeoutMs,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const response = await result.response;
      const respondingModel = response?.modelVersion || modelName;
      return { response, text: response.text(), respondingModel };
    } catch (err) {
      clearTimeout(timer);
      const errType = classifyGeminiError(err);

      if (errType === "not_found") {
        markModelUnavailable(modelName, err.message);
        err._aiAction = "skip_dead";
        throw err;
      }

      if (errType === "rate_limit") {
        err._aiAction = "skip_rate_limit";
        throw err;
      }

      if (errType === "transient" && tryIdx < maxTriesForTransient) {
        const afterFailureRemaining = requestDeadlineMs - Date.now();
        if (afterFailureRemaining > TRANSIENT_RETRY_DELAY_MS + 1500) {
          console.warn(`[AI Retry] Gangguan sementara (${modelName}): ${err.message}. Mencoba ulang 1x...`);
          await sleep(TRANSIENT_RETRY_DELAY_MS);
          continue;
        }
      }

      err._aiAction = errType === "transient" ? "next_transient" : "next_other";
      throw err;
    }
  }
}

/**
 * Clean and parse JSON response from Gemini
 */
function cleanAndParseJSON(text) {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```\s*$/i, "");
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```\s*/, "").replace(/```\s*$/i, "");
  }
  cleaned = cleaned.trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(cleaned);
}

/**
 * Validasi dan Sanitisasi Placeholder Canva Ipsum Toolkit
 */
function validatePlaceholders(aiResult, outputLanguage = 'id') {
  const isEn = outputLanguage === 'en';
  const toolkit = isEn ? english : indonesia;
  const officialPhone = isEn ? toolkit.kontak.phoneNumber : toolkit.kontak.nomorTelepon;
  const officialMobile = isEn ? toolkit.kontak.mobileNumber : toolkit.kontak.nomorPonsel;
  const officialWebsite = isEn ? toolkit.kontak.website : toolkit.kontak.website;
  const officialEmail = isEn ? toolkit.kontak.email : toolkit.kontak.email;
  const officialSocial = isEn ? toolkit.kontak.socialMedia : toolkit.kontak.mediaSosial;
  const officialAddress = isEn ? toolkit.alamatPendek : toolkit.alamatFisik;
  const officialAccount = isEn ? toolkit.nomorAman.nomorAkun12Digit : toolkit.nomorAman.nomorRekening;

  let violationsCount = 0;

  if (!aiResult || !Array.isArray(aiResult.slides)) {
    return { isValid: true, violationsCount: 0, sanitizedResult: aiResult };
  }

  aiResult.slides.forEach((slide) => {
    // 1. Sanitize title & subtitle
    ['title', 'subtitle'].forEach((field) => {
      if (typeof slide[field] === 'string' && slide[field]) {
        const addressPattern = /(jl\.|jalan\s+|street\s+|st\.,\s*|avenue|blvd)[^,\n\.\;]*/gi;
        if (addressPattern.test(slide[field]) && !slide[field].includes('Mangga Muda 17A') && !slide[field].includes('123 Anywhere St')) {
          slide[field] = slide[field].replace(addressPattern, officialAddress);
          violationsCount++;
        }
      }
    });

    // 2. Sanitize content array
    if (Array.isArray(slide.content)) {
      slide.content = slide.content.map((item) => {
        if (typeof item !== 'string') return item;
        let text = item;

        // A. Cek & Ganti Alamat Fisik
        const addressPattern = /(jl\.|jalan\s+|street\s+|st\.,\s*|avenue|blvd)[^,\n\.\;]*/gi;
        if (addressPattern.test(text) && !text.includes('Mangga Muda 17A') && !text.includes('123 Anywhere St')) {
          text = text.replace(addressPattern, officialAddress);
          violationsCount++;
        }

        // B. Cek & Ganti Email
        const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
        if (emailPattern.test(text)) {
          text = text.replace(emailPattern, (matched) => {
            if (matched.toLowerCase() === officialEmail.toLowerCase()) return matched;
            violationsCount++;
            return officialEmail;
          });
        }

        // C. Cek & Ganti Website / Domain
        const urlPattern = /\b(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+\.(?:com|co\.id|id|org|io|net))\b/g;
        if (urlPattern.test(text)) {
          text = text.replace(urlPattern, (matched) => {
            if (matched.includes('situssupercanggih') || matched.includes('reallygreatsite')) return matched;
            violationsCount++;
            return officialWebsite;
          });
        }

        // D. Cek & Ganti Nomor Rekening
        const bankPattern = /(?:rekening|rek|account\s+no\.?|acc\s+no\.?)\s*[:=]?\s*(\d{8,16})/gi;
        if (bankPattern.test(text)) {
          text = text.replace(bankPattern, (match, digits) => {
            if (digits === officialAccount) return match;
            violationsCount++;
            return isEn ? `Account No: ${officialAccount}` : `No. Rekening: ${officialAccount}`;
          });
        }

        return text;
      });
    }

    // 3. Khusus slide penutup
    const isClosing = slide.slideType === 'closing' || (slide.layoutId && slide.layoutId.includes('closing'));
    if (isClosing && Array.isArray(slide.content)) {
      if (slide.content.length === 0) {
        slide.content = isEn
          ? [
              `Phone: ${officialPhone}`,
              `Email: ${officialEmail}`,
              `Website: ${officialWebsite}`,
              `Address: ${officialAddress}`,
            ]
          : [
              `Telepon: ${officialPhone}`,
              `Email: ${officialEmail}`,
              `Website: ${officialWebsite}`,
              `Alamat: ${officialAddress}`,
            ];
      } else {
        slide.content = slide.content.map((line) => {
          if (typeof line !== 'string') return line;
          if (line.toLowerCase().includes('email') || line.includes('@')) {
            return `Email: ${officialEmail}`;
          }
          if (line.toLowerCase().includes('web') || line.includes('www.')) {
            return `Website: ${officialWebsite}`;
          }
          if (line.toLowerCase().includes('telepon') || line.toLowerCase().includes('phone') || line.toLowerCase().includes('telp')) {
            return isEn ? `Phone: ${officialPhone}` : `Telepon: ${officialPhone}`;
          }
          if (line.toLowerCase().includes('alamat') || line.toLowerCase().includes('address') || line.toLowerCase().includes('jl.')) {
            return isEn ? `Address: ${officialAddress}` : `Alamat: ${officialAddress}`;
          }
          return line;
        });
      }
    }
  });

  return {
    isValid: violationsCount === 0,
    violationsCount,
    sanitizedResult: aiResult,
  };
}

/**
 * Normalisasi dan validasi slide agar mematuhi Auto Layout Design System (Maksimal 15 slide)
 */
function normalizeSlideDeckLayouts(slides, totalCount, options = {}) {
  const { layoutMode = 'auto', layoutSelections = [] } = options;
  const isManual = layoutMode === 'manual' && Array.isArray(layoutSelections) && layoutSelections.length > 0;
  const count = Math.min(Math.max(totalCount || slides.length || 5, 1), 15);
  const sliced = slides.slice(0, count);

  let normalized = sliced.map((slide, idx) => {
    const slideNumber = slide.slideNumber || idx + 1;
    let content = Array.isArray(slide.content) ? slide.content : [];

    if (content.length > 6) {
      content = normalizePoints(content);
    }

    const calculatedPointCount = content.length;

    // Jika manual mode, ambil layout yang dipilih user
    let finalLayoutId;
    if (isManual) {
      const userSel = layoutSelections.find((item) => item.slideNumber === slideNumber);
      finalLayoutId = userSel?.layoutId || slide.layoutId || 'three-points';
    } else {
      const computedLayout = selectLayout({ ...slide, content, slideNumber }, count, idx);
      finalLayoutId = slide.layoutId || computedLayout;
    }

    let slideType = slide.slideType || "content";
    if (idx === 0 || finalLayoutId === "cover-front" || finalLayoutId === "cover-front-editorial" || finalLayoutId.startsWith("cover-p")) {
      slideType = "cover";
    } else if (idx === count - 1 || finalLayoutId === "cover-back" || finalLayoutId === "cover-back-statement" || finalLayoutId.startsWith("closing-p")) {
      slideType = "closing";
    } else if (finalLayoutId === "table-of-contents" || finalLayoutId.startsWith("agenda-")) {
      slideType = "agenda";
    } else if (finalLayoutId === "chart" || finalLayoutId === "chart-stat" || finalLayoutId.startsWith("chart-p")) {
      slideType = "chart";
    } else if (finalLayoutId === "testimonial" || finalLayoutId === "testimonial-cards" || finalLayoutId.startsWith("testi-p")) {
      slideType = "testimonial";
    }

    const layoutReason = slide.layoutReason || generateLayoutReason(slide, finalLayoutId);

    return {
      slideNumber,
      slideType,
      layoutId: finalLayoutId,
      pointCount: calculatedPointCount,
      layoutReason,
      title: slide.title || (idx === 0 ? "Judul Presentasi" : `Slide ${slideNumber}`),
      subtitle: slide.subtitle || (idx === 0 ? "Presentasi Master Berbasis AI" : undefined),
      content,
    };
  });

  // Hanya jalankan validateConsecutiveLayouts jika BUKAN manual mode
  if (!isManual) {
    normalized = validateConsecutiveLayouts(normalized);
  }

  return normalized;
}

/**
 * Buat slide pengganti yang substantif, kontekstual, dan bebas dummy text
 */
function createDynamicSubstantiveSlide(slideNumber, layoutId, userTitle, userDescription, outputLanguage = 'id', totalSlides = 5) {
  const isEn = (outputLanguage || 'id').toLowerCase() === 'en';
  const safeTitle = userTitle || (isEn ? 'Strategic Focus' : 'Fokus Strategis');

  // Tentukan judul dan konten berdasarkan slideNumber
  if (slideNumber === 1) {
    return {
      slideNumber: 1,
      slideType: 'cover',
      layoutId: layoutId || 'cover-front',
      pointCount: 0,
      layoutReason: isEn ? `Opening cover presenting ${safeTitle}` : `Slide pembuka memuat judul utama ${safeTitle}`,
      title: safeTitle,
      subtitle: userDescription ? userDescription.slice(0, 100) : (isEn ? 'Strategic Executive Framework' : 'Panduan Strategis & Kerangka Eksekusi'),
      content: [],
    };
  }

  if (slideNumber === 2 && (layoutId === 'table-of-contents' || layoutId.startsWith('agenda-'))) {
    // Sesuaikan jumlah poin agenda dengan jumlah slide isi (totalSlides - 2), antara 2 s/d 8
    const contentSlideCount = Math.max(2, Math.min(8, (totalSlides || 5) - 2));
    const allTopicsEn = [
      `Context & Core Objectives of ${safeTitle}`,
      `Methodological Architecture & Strategy`,
      `Actionable Tactical Implementation`,
      `Performance Metrics & Measurable Outcomes`,
      `Key Stakeholder Alignment & Governance`,
      `Technology Stack & Infrastructure`,
      `Continuous Optimization & Scaling`,
      `Roadmap & Final Recommendations`,
    ];
    const allTopicsId = [
      `Latar Belakang & Urgensi ${safeTitle}`,
      `Pilar Strategis & Metodologi Utama`,
      `Rencana Eksekusi & Tahapan Praktis`,
      `Indikator Keberhasilan & Dampak Kinerja`,
      `Penyelarasan Pemangku Kepentingan`,
      `Fondasi Infrastruktur & Teknologi`,
      `Optimalisasi & Skalabilitas Berkelanjutan`,
      `Peta Jalan & Rekomendasi Akhir`,
    ];

    const selectedTopics = (isEn ? allTopicsEn : allTopicsId).slice(0, contentSlideCount);
    const numberedContent = selectedTopics.map((topic, idx) => `${String(idx + 1).padStart(2, '0')}. ${topic}`);

    return {
      slideNumber: 2,
      slideType: 'agenda',
      layoutId: layoutId || 'table-of-contents',
      pointCount: contentSlideCount,
      layoutReason: isEn ? `Agenda overview (${contentSlideCount} topics) for ${safeTitle}` : `Agenda pembahasan (${contentSlideCount} topik) ${safeTitle}`,
      title: isEn ? 'Table of Contents' : 'Agenda Pembahasan',
      subtitle: isEn ? `Structured overview of ${safeTitle}` : `Rangkaian pembahasan ${safeTitle}`,
      content: numberedContent,
    };
  }

  // Slide konten substantif yang diturunkan langsung dari safeTitle
  const dynamicPillars = generateTopicDerivedSubtopics({
    slideTitle: `Pilar Utama ${safeTitle}`,
    presentationTopic: safeTitle,
    targetCount: 3,
    isEn,
  });

  const topicsId = [
    {
      title: `Pilar Utama ${safeTitle}`,
      points: dynamicPillars,
    },
    {
      title: `Langkah Eksekusi ${safeTitle}`,
      points: [
        `Fase Penyiapan: Menyiapkan infrastruktur pendukung, dokumentasi prosedur, dan alokasi tim sebelum pelaksanaan dimulai.`,
        `Fase Implementasi: Meluncurkan inisiatif terarah secara bertahap dengan pengawasan kualitas berkala untuk meminimalkan risiko.`,
        `Fase Evaluasi: Menganalisis hasil penerapan menggunakan indikator kinerja kunci guna menyempurnakan efisiensi proses.`,
      ],
    },
    {
      title: `Indikator Capaian ${safeTitle}`,
      points: [
        `Efisiensi Operasional: Menargetkan penghematan waktu siklus kerja hingga 35% melalui otomatisasi dan penyederhanaan alur.`,
        `Kualitas & Akurasi: Menjaga standar kepuasan pemangku kepentingan di atas 90% dengan verifikasi mutu berlapis.`,
      ],
    },
  ];

  const topicsEn = [
    {
      title: `Core Strategic Pillars of ${safeTitle}`,
      points: dynamicPillars,
    },
    {
      title: `Tactical Execution Plan for ${safeTitle}`,
      points: [
        `Readiness Phase: Establishing foundation architectures, operational guidelines, and resource allocation before rollout.`,
        `Implementation Phase: Deploying targeted initiatives iteratively with quality safeguards to mitigate operational risks.`,
        `Synthesis Phase: Analyzing outcome metrics against primary benchmarks to refine long-term efficiency and impact.`,
      ],
    },
    {
      title: `Key Performance Benchmarks`,
      points: [
        `Operational Efficiency: Target a 35% reduction in cycle duration through workflow streamlining and automated toolchains.`,
        `Quality Standards: Sustain stakeholder satisfaction ratings above 90% through rigorous multi-tier verification.`,
      ],
    },
  ];

  const topics = isEn ? topicsEn : topicsId;
  const topicData = topics[(slideNumber - 2) % topics.length] || topics[0];

  return {
    slideNumber,
    slideType: 'content',
    layoutId: layoutId || 'three-points',
    pointCount: topicData.points.length,
    layoutReason: isEn ? `Substantive content supporting ${safeTitle}` : `Pembahasan mendalam mendukung ${safeTitle}`,
    title: topicData.title,
    subtitle: isEn ? `Actionable insight on ${safeTitle}` : `Penjelasan konkret ${safeTitle}`,
    content: topicData.points,
  };
}

/**
 * Fallback cerdas yang dinamis 100% mengikuti judul user dan layout pilihan
 */
function getRuleBasedFallback({
  title,
  description,
  outputLanguage = "id",
  slideCount = 5,
  layoutMode = "auto",
  layoutSelections = [],
}) {
  const isEn = (outputLanguage || "id").toLowerCase() === "en";
  const count = Math.min(Math.max(parseInt(slideCount) || 5, 1), 15);
  const safeTitle = title || (isEn ? "Strategic Master Presentation" : "Presentasi Master Strategis");
  const safeDesc = description || (isEn ? "Actionable Framework and Core Directives" : "Rencana Strategis dan Panduan Implementasi");
  const isManual = layoutMode === "manual" && Array.isArray(layoutSelections) && layoutSelections.length > 0;

  const defaultPairing = FONT_PAIRINGS[0]; // Montserrat + Open Sans

  const generatedSlides = [];
  for (let i = 1; i <= count; i++) {
    let layoutId = "three-points";
    if (isManual) {
      const userSel = layoutSelections.find((item) => item.slideNumber === i);
      if (userSel) layoutId = userSel.layoutId;
    } else {
      if (i === 1) layoutId = "cover-front";
      else if (i === count) layoutId = "cover-back";
      else if (i === 2 && count >= 4) layoutId = "table-of-contents";
      else if (i === 3) layoutId = "comparison";
      else if (i === 4) layoutId = "three-points";
      else if (i === 5) layoutId = "steps";
      else if (i === 6) layoutId = "chart";
      else layoutId = "three-points";
    }

    if (i === count && (layoutId === "cover-back" || layoutId.startsWith("closing-"))) {
      generatedSlides.push({
        slideNumber: i,
        slideType: "closing",
        layoutId,
        pointCount: 0,
        layoutReason: isEn ? `Closing slide for ${safeTitle}` : `Slide penutup dan call to action untuk ${safeTitle}`,
        title: isEn ? "Initiate Your Strategy" : "Mulai Langkah Transformasi Anda",
        subtitle: isEn ? `Consult and collaborate on ${safeTitle}` : `Konsultasi & sesi diskusi lanjutan mengenai ${safeTitle}`,
        content: isEn
          ? [
              "Email: hello@reallygreatsite.com",
              "Website: www.reallygreatsite.com",
              "Address: 123 Anywhere St., Any City",
            ]
          : [
              "Email: halo@situssupercanggih.co.id",
              "Website: www.situssupercanggih.co.id",
              "Alamat: Jl. Mangga Muda 17A, Cilandak, Jakarta Selatan 12310",
            ],
      });
    } else {
      generatedSlides.push(createDynamicSubstantiveSlide(i, layoutId, safeTitle, safeDesc, outputLanguage, count));
    }
  }

  const normalizedSlides = normalizeSlideDeckLayouts(generatedSlides, count, { layoutMode, layoutSelections });

  const layouts = normalizedSlides.map((s) => ({
    slideNumber: s.slideNumber,
    slideType: s.slideType,
    layout: s.layoutId,
    layoutId: s.layoutId,
    pointCount: s.pointCount,
    layoutReason: s.layoutReason,
  }));

  return {
    success: true,
    data: {
      slides: normalizedSlides,
      designRecommendation: {
        fonts: {
          heading: defaultPairing.heading,
          body: defaultPairing.body,
          rationale: defaultPairing.rationale,
        },
        layouts,
      },
    },
    isFallback: true,
  };
}

/**
 * Main AI generation function for Base Master (Hitam & Putih)
 * Menerapkan alur 3 tahap dengan validasi slide bebas dummy text & retry per slide
 */
async function generateCopywriting(input, deps = {}) {
  const {
    title,
    description = "",
    outputLanguage = "id",
    slideCount = 5,
    layoutMode = "auto",
    layoutSelections = [],
  } = input;

  const effectiveSlideCount = Math.min(Math.max(parseInt(slideCount) || 5, 1), 15);
  const isEn = (outputLanguage || "id").toLowerCase() === "en";
  const reqStartedNs = process.hrtime.bigint();
  const requestDeadlineMs = Date.now() + (deps.totalBudgetMs || TOTAL_GENERATE_BUDGET_MS);
  const perAttemptTimeoutMs = deps.perAttemptTimeoutMs || PER_ATTEMPT_GENERATE_TIMEOUT_MS;
  let attempts = 0;

  const aiConfig = deps.aiConfig || (await getEffectiveAiConfig());
  const apiKey = aiConfig.apiKey;

  if (!apiKey || apiKey === "your_gemini_api_key_here" || apiKey.trim() === "") {
    console.warn("GEMINI_API_KEY tidak dikonfigurasi. Menggunakan rule-based fallback.");
    const fallbackResult = getRuleBasedFallback({
      title,
      description,
      outputLanguage,
      slideCount: effectiveSlideCount,
      layoutMode,
      layoutSelections,
    });
    return {
      ...fallbackResult,
      meta: { model: "local-fallback", attempts: 0, usedLocalFallback: true },
    };
  }

  const modelsToTry = deps.modelsToTry || getOrderedGeminiModels(aiConfig.model);

  for (const modelName of modelsToTry) {
    if (Date.now() >= requestDeadlineMs - 1500) {
      console.warn("[AI Generation] Batas waktu total permintaan hampir habis, beralih ke fallback lokal.");
      break;
    }

    try {
      const genAI = deps.genAI || new GoogleGenerativeAI(apiKey);
      const generationConfig = {
        temperature: 0.65,
        responseMimeType: "application/json",
      };

      // ─── PERCOBAAN 1: Prompt Standar ─────────────────────────
      console.log(`[AI Generation] Percobaan 1: Mengirim prompt ke ${modelName} (mode: ${layoutMode})...`);
      const prompt = buildMasterPrompt({
        title,
        description,
        outputLanguage,
        slideCount: effectiveSlideCount,
        retryContext: false,
        layoutMode,
        layoutSelections,
      });

      const firstCall = await callModelWithRetry({
        genAI,
        modelName,
        generationConfig,
        prompt,
        perAttemptTimeoutMs,
        requestDeadlineMs,
        onAttempt: () => { attempts += 1; },
        modelFactory: deps.modelFactory,
      });
      let respondingModel = firstCall.respondingModel || modelName;
      let parsed = cleanAndParseJSON(firstCall.text);

      if (!parsed.slides || !Array.isArray(parsed.slides) || parsed.slides.length === 0) {
        throw new Error("Format respons AI tidak memiliki array 'slides' yang valid");
      }

      // Validasi Relevansi Konten
      let relevance = validateContentRelevance(parsed, title);
      console.log(`[AI Validation] Percobaan 1 Relevansi: ${relevance.relevanceScore}% (${relevance.relevantSlides}/${relevance.totalSlides} slide cocok)`);

      // ─── PERCOBAAN 2: Jika relevansi < 60%, Jalankan Retry Deck Penuh ─────
      if (!relevance.isRelevant && requestDeadlineMs - Date.now() > 3000) {
        console.warn(`[AI Validation] Relevansi rendah (${relevance.relevanceScore}% < 60%). Percobaan 2: Menjalankan retry dengan instruksi anti-drift tegas...`);
        const retryPrompt = buildMasterPrompt({
          title,
          description,
          outputLanguage,
          slideCount: effectiveSlideCount,
          retryContext: true,
          layoutMode,
          layoutSelections,
        });

        try {
          const retryCall = await callModelWithRetry({
            genAI,
            modelName,
            generationConfig,
            prompt: retryPrompt,
            perAttemptTimeoutMs,
            requestDeadlineMs,
            onAttempt: () => { attempts += 1; },
            modelFactory: deps.modelFactory,
          });
          respondingModel = retryCall.respondingModel || respondingModel;
          const retryParsed = cleanAndParseJSON(retryCall.text);

          if (retryParsed.slides && Array.isArray(retryParsed.slides) && retryParsed.slides.length > 0) {
            const retryRelevance = validateContentRelevance(retryParsed, title);
            console.log(`[AI Validation] Percobaan 2 Relevansi: ${retryRelevance.relevanceScore}% (${retryRelevance.relevantSlides}/${retryRelevance.totalSlides} slide cocok)`);
            if (retryRelevance.relevanceScore >= relevance.relevanceScore) {
              parsed = retryParsed;
              relevance = retryRelevance;
            }
          }
        } catch (retryErr) {
          console.warn("[AI Validation] Percobaan 2 gagal di-parse:", retryErr.message);
        }
      }

      // Potong ke tepat effectiveSlideCount
      if (parsed.slides.length > effectiveSlideCount) {
        parsed.slides = parsed.slides.slice(0, effectiveSlideCount);
      }

      const slideCountResult = Math.min(parsed.slides.length, effectiveSlideCount);
      parsed.slides = normalizeSlideDeckLayouts(parsed.slides, slideCountResult, { layoutMode, layoutSelections });

      // ─── VALIDASI KONTEN SLIDE & RETRY PER-SLIDE (BEBAS DUMMY TEXT) ─────
      let slideValidation = validateSlideContent(parsed.slides, title, outputLanguage);
      if (!slideValidation.isValid) {
        console.warn(`[Slide Content Validator] Ditemukan ${slideValidation.invalidSlides.length} slide invalid/dummy. Menjalankan targeted single-slide retry...`);

        for (const invalidInfo of slideValidation.invalidSlides) {
          let fixedSlide = null;
          const targetIndex = parsed.slides.findIndex((s) => s.slideNumber === invalidInfo.slideNumber);
          if (targetIndex === -1) continue;

          const currentSlide = parsed.slides[targetIndex];

          // Lakukan retry hingga 2 kali untuk slide bermasalah selama masih ada waktu anggaran
          for (let attempt = 1; attempt <= 2; attempt++) {
            if (requestDeadlineMs - Date.now() < 2000) break;
            try {
              console.log(`[Slide Retry] Mencoba perbaiki Slide ${invalidInfo.slideNumber} (Percobaan ${attempt})...`);
              const singlePrompt = buildSingleSlideRetryPrompt({
                slideNumber: invalidInfo.slideNumber,
                layoutId: currentSlide.layoutId || 'three-points',
                currentTitle: currentSlide.title || '',
                userTitle: title,
                userDescription: description,
                outputLanguage,
                reasons: invalidInfo.reasons,
              });

              const singleCall = await callModelWithRetry({
                genAI,
                modelName,
                generationConfig,
                prompt: singlePrompt,
                perAttemptTimeoutMs,
                requestDeadlineMs,
                onAttempt: () => { attempts += 1; },
                modelFactory: deps.modelFactory,
              });
              respondingModel = singleCall.respondingModel || respondingModel;
              const singleParsed = cleanAndParseJSON(singleCall.text);

              if (singleParsed && singleParsed.title && !isDummyText(singleParsed.title)) {
                if (Array.isArray(singleParsed.content) && singleParsed.content.length > 0) {
                  const hasDummy = singleParsed.content.some((c) => isDummyText(c));
                  if (!hasDummy) {
                    fixedSlide = {
                      ...currentSlide,
                      ...singleParsed,
                      slideNumber: invalidInfo.slideNumber,
                      layoutId: currentSlide.layoutId,
                    };
                    console.log(`✅ [Slide Retry] Slide ${invalidInfo.slideNumber} berhasil diperbaiki melalui AI retry!`);
                    break;
                  }
                }
              }
            } catch (singleErr) {
              console.warn(`[Slide Retry] Gagal pada percobaan ${attempt} untuk slide ${invalidInfo.slideNumber}:`, singleErr.message);
            }
          }

          // Jika setelah 2 kali retry AI masih gagal, gantikan dengan slide substantif rule-based
          if (!fixedSlide) {
            console.log(`⚠️ [Slide Retry] Menggunakan dynamic substantive generator untuk Slide ${invalidInfo.slideNumber}.`);
            fixedSlide = createDynamicSubstantiveSlide(
              invalidInfo.slideNumber,
              currentSlide.layoutId,
              title,
              description,
              outputLanguage,
              slideCountResult
            );
          }

          parsed.slides[targetIndex] = fixedSlide;
        }

        // Re-normalisasi setelah perbaikan slide
        parsed.slides = normalizeSlideDeckLayouts(parsed.slides, slideCountResult, { layoutMode, layoutSelections });
      }

      // Validasi dan Sanitisasi Placeholder Text Toolkit (Canva Ipsum)
      const placeholderCheck = validatePlaceholders(parsed, outputLanguage);
      if (!placeholderCheck.isValid) {
        console.log(`[Placeholder Sanitizer] Berhasil membersihkan dan mengganti ${placeholderCheck.violationsCount} placeholder acak.`);
      }
      parsed = placeholderCheck.sanitizedResult;

      parsed.designRecommendation = parsed.designRecommendation || {};

      let headingFont = parsed.designRecommendation.fonts?.heading;
      let bodyFont = parsed.designRecommendation.fonts?.body;

      if (!isValidFont(headingFont) || !isValidFont(bodyFont)) {
        const fallbackPair = getRandomPairing();
        headingFont = fallbackPair.heading;
        bodyFont = fallbackPair.body;
      }

      parsed.designRecommendation.fonts = {
        heading: headingFont,
        body: bodyFont,
        rationale:
          parsed.designRecommendation.fonts?.rationale ||
          (isEn
            ? "Curated professional font pairing for executive black-and-white master deck."
            : "Kombinasi font profesional dan elegan dari text toolkit untuk master hitam-putih."),
      };

      delete parsed.designRecommendation.colors;

      parsed.designRecommendation.layouts = parsed.slides.map((s) => ({
        slideNumber: s.slideNumber,
        slideType: s.slideType,
        layout: s.layoutId,
        layoutId: s.layoutId,
        pointCount: s.pointCount,
        layoutReason: s.layoutReason,
      }));

      const totalMs = Math.round(Number(process.hrtime.bigint() - reqStartedNs) / 1e6);
      console.log(`✅ [AI Generation] model=${respondingModel} (called=${modelName}) attempts=${attempts} durationMs=${totalMs} slides=${parsed.slides.length}`);

      return {
        success: true,
        data: parsed,
        meta: {
          model: respondingModel,
          attempts,
          usedLocalFallback: false,
        },
      };
    } catch (err) {
      if (err.code === "TOTAL_BUDGET_EXCEEDED") {
        console.warn(`[AI Generation] ${err.message}`);
        break;
      }
      console.warn(`[AI Generation] Model ${modelName} gagal (${err._aiAction || 'error'}):`, err.message);
    }
  }

  // Jika seluruh model Gemini gagal, aktifkan rule-based fallback cerdas
  const totalMs = Math.round(Number(process.hrtime.bigint() - reqStartedNs) / 1e6);
  console.warn(`⚠️ [AI Generation] Semua model gagal, memakai Rule-Based Fallback lokal. attempts=${attempts} durationMs=${totalMs}`);
  const fallbackResult = getRuleBasedFallback({
    title,
    description,
    outputLanguage,
    slideCount: effectiveSlideCount,
    layoutMode,
    layoutSelections,
  });
  return {
    ...fallbackResult,
    meta: {
      model: "local-fallback",
      attempts,
      usedLocalFallback: true,
    },
  };
}

/**
 * Regenerate points for a single slide when layout changes to a higher point count
 */
async function regenerateSlideContent({
  slideTitle,
  slideTheme,
  currentLayoutId,
  newLayoutId,
  outputLanguage = 'id',
  existingContent = [],
  newPointCount = 3,
}, deps = {}) {
  const isEn = (outputLanguage || 'id').toLowerCase() === 'en';
  const targetCount = Math.min(Math.max(parseInt(newPointCount, 10) || 3, 1), 6);
  const safeTitle = slideTitle || (isEn ? 'Strategic Focus' : 'Fokus Strategis');
  const safeTheme = slideTheme || safeTitle;
  const reqStartedNs = process.hrtime.bigint();
  const requestDeadlineMs = Date.now() + (deps.totalBudgetMs || TOTAL_REGEN_BUDGET_MS);
  const perAttemptTimeoutMs = deps.perAttemptTimeoutMs || PER_ATTEMPT_REGEN_TIMEOUT_MS;
  let attempts = 0;

  const validExisting = (existingContent || [])
    .filter((p) => p && typeof p === 'string' && !isDummyText(p));

  const buildSubstantiveFallbackPoints = () => {
    return generateTopicDerivedSubtopics({
      slideTitle: safeTitle,
      presentationTopic: safeTheme,
      existingPoints: validExisting,
      targetCount,
      isEn,
    });
  };

  const aiConfig = deps.aiConfig || (await getEffectiveAiConfig());
  const apiKey = aiConfig.apiKey;
  if (apiKey && apiKey !== "your_gemini_api_key_here" && apiKey.trim() !== "") {
    const genAI = deps.genAI || new GoogleGenerativeAI(apiKey);
    const candidateModels = deps.modelsToTry || getOrderedGeminiModels(aiConfig.model);

    const prompt = buildRegenerateSlidePrompt({
      slideTitle: safeTitle,
      slideTheme: safeTheme,
      currentLayoutId,
      newLayoutId,
      outputLanguage: isEn ? 'en' : 'id',
      existingContent: validExisting,
      newPointCount: targetCount,
    });

    for (const modelName of candidateModels) {
      if (Date.now() >= requestDeadlineMs - 1500) {
        console.warn("[Slide Regeneration] Batas waktu total tercapai, beralih ke fallback lokal.");
        break;
      }

      try {
        const generationConfig = {
          temperature: 0.3,
          topP: 0.85,
          maxOutputTokens: 2048,
        };

        const callRes = await callModelWithRetry({
          genAI,
          modelName,
          generationConfig,
          prompt,
          perAttemptTimeoutMs,
          requestDeadlineMs,
          onAttempt: () => { attempts += 1; },
          modelFactory: deps.modelFactory,
        });

        const respondingModel = callRes.respondingModel || modelName;
        const parsed = cleanAndParseJSON(callRes.text);

        if (parsed && Array.isArray(parsed.points) && parsed.points.length > 0) {
          const cleanedPoints = parsed.points
            .map((p) => String(p).trim())
            .filter((p) => p && !isDummyText(p));

          if (cleanedPoints.length >= targetCount) {
            const totalMs = Math.round(Number(process.hrtime.bigint() - reqStartedNs) / 1e6);
            console.log(`✅ [Slide Regeneration] model=${respondingModel} (called=${modelName}) attempts=${attempts} durationMs=${totalMs}`);
            return {
              success: true,
              data: {
                slideTitle: parsed.title || safeTitle,
                points: cleanedPoints.slice(0, targetCount),
                isFallback: false,
              },
              meta: {
                model: respondingModel,
                attempts,
                usedLocalFallback: false,
              },
            };
          } else if (cleanedPoints.length > 0) {
            const completed = generateTopicDerivedSubtopics({
              slideTitle: safeTitle,
              presentationTopic: safeTheme,
              existingPoints: cleanedPoints,
              targetCount,
              isEn,
            });
            const totalMs = Math.round(Number(process.hrtime.bigint() - reqStartedNs) / 1e6);
            console.log(`✅ [Slide Regeneration] (partial+local) model=${respondingModel} (called=${modelName}) attempts=${attempts} durationMs=${totalMs}`);
            return {
              success: true,
              data: {
                slideTitle: parsed.title || safeTitle,
                points: completed,
                isFallback: false,
              },
              meta: {
                model: respondingModel,
                attempts,
                usedLocalFallback: false,
              },
            };
          }
        }
      } catch (geminiErr) {
        if (geminiErr.code === "TOTAL_BUDGET_EXCEEDED") {
          console.warn(`[Slide Regeneration] ${geminiErr.message}`);
          break;
        }
        console.warn(`[Slide Regeneration] Model ${modelName} failed (${geminiErr._aiAction || 'error'}):`, geminiErr.message);
      }
    }
  }

  // Fallback if AI call fails or is unavailable
  const fallbackPoints = buildSubstantiveFallbackPoints();
  const totalMs = Math.round(Number(process.hrtime.bigint() - reqStartedNs) / 1e6);
  console.warn(`⚠️ [Slide Regeneration] Fallback lokal aktif. attempts=${attempts} durationMs=${totalMs}`);
  return {
    success: true,
    data: {
      slideTitle: safeTitle,
      points: fallbackPoints,
      isFallback: true,
    },
    meta: {
      model: "local-fallback",
      attempts,
      usedLocalFallback: true,
    },
  };
}

module.exports = {
  generateCopywriting,
  regenerateSlideContent,
  getRuleBasedFallback,
  normalizeSlideDeckLayouts,
  validatePlaceholders,
  createDynamicSubstantiveSlide,
};
