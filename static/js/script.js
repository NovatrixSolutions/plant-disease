// // ================================================
// // ADVANCED UI + FIXED VOICE SYSTEM
// // ================================================

// // DOM refs
// const imageInput = document.getElementById('imageInput');
// const previewImg = document.getElementById('previewImg');
// const fileNameEl = document.getElementById('fileName');
// const fileSizeEl = document.getElementById('fileSize');
// const fileResEl = document.getElementById('fileRes');
// const predictBtn = document.getElementById('predictBtn');
// const spinner = document.getElementById('spinner');

// const resultCard = document.getElementById('resultCard');
// const diseaseTitle = document.getElementById('diseaseTitle');
// const confidenceEl = document.getElementById('confidence');
// const treatmentSummary = document.getElementById('treatmentSummary');
// const treatmentSteps = document.getElementById('treatmentSteps');
// const heatmapImg = document.getElementById('heatmapImg');
// const lastConvEl = document.getElementById('lastConv');
// const downloadOverlay = document.getElementById('downloadOverlay');
// const historyList = document.getElementById('historyList');
// const saveToHistoryBtn = document.getElementById('saveToHistoryBtn');
// const clearHistoryBtn = document.getElementById('clearHistoryBtn');

// const speakBtn = document.getElementById('speakBtn');
// const voiceSelect = document.getElementById('voiceSelect');
// const voiceToggle = document.getElementById('voiceToggle');

// let currentUpload = null;
// let lastOverlayBase64 = null;
// let lastResult = null;

// const LS_KEY = "plant_ai_history_v1";
// const VOICE_PREF_KEY = "voice_enabled";

// // ======================================================
// // IMAGE UPLOAD + PREVIEW
// // ======================================================

// const fileDrop = document.getElementById("fileDrop");
// ["dragenter", "dragover"].forEach(ev =>
//   fileDrop.addEventListener(ev, e => {
//     e.preventDefault();
//     fileDrop.classList.add("drag");
//   })
// );

// ["dragleave", "drop"].forEach(ev =>
//   fileDrop.addEventListener(ev, e => {
//     e.preventDefault();
//     fileDrop.classList.remove("drag");
//   })
// );

// fileDrop.addEventListener("drop", e => {
//   const f = e.dataTransfer.files[0];
//   if (f) setFile(f);
// });

// imageInput.addEventListener("change", e => {
//   const f = e.target.files[0];
//   if (f) setFile(f);
// });

// function setFile(file) {
//   currentUpload = file;
//   fileNameEl.textContent = file.name;
//   fileSizeEl.textContent = (file.size / 1024).toFixed(1) + " KB";

//   const reader = new FileReader();
//   reader.onload = () => (previewImg.src = reader.result);
//   reader.readAsDataURL(file);

//   getImageResolution(file)
//     .then(res => {
//       fileResEl.textContent = res.width + "x" + res.height;
//     })
//     .catch(() => (fileResEl.textContent = "—"));

//   predictBtn.disabled = false;
// }

// function getImageResolution(file) {
//   return new Promise((resolve, reject) => {
//     const img = new Image();
//     img.onload = () =>
//       resolve({ width: img.naturalWidth, height: img.naturalHeight });
//     img.onerror = reject;
//     img.src = URL.createObjectURL(file);
//   });
// }

// // ======================================================
// // RUN PREDICTION
// // ======================================================

// predictBtn.addEventListener("click", async () => {
//   if (!currentUpload) return alert("Choose an image first.");

//   predictBtn.disabled = true;
//   spinner.classList.remove("hidden");

//   try {
//     const form = new FormData();
//     form.append("file", currentUpload);
//     // Send currently selected language so backend can also include the "treatment" for that language
//     if (typeof selectedLang !== "undefined") form.append("lang", selectedLang);

//     const res = await fetch("/predict", {
//       method: "POST",
//       body: form
//     });

//     if (!res.ok) {
//       alert("Prediction failed.");
//       return;
//     }

//     const data = await res.json();

//     // showResult will now prefer treatment_multi (if present) and apply selectedLang
//     showResult(data);

//     lastResult = data;
//     lastOverlayBase64 = data.gradcam_base64;

//     addToHistory({
//       ts: Date.now(),
//       name: currentUpload.name,
//       disease: data.disease,
//       confidence: data.confidence
//     });
//   } catch (err) {
//     console.error(err);
//     alert("Prediction error: " + err.message);
//   }

//   spinner.classList.add("hidden");
//   predictBtn.disabled = false;
// });

// function showResult(data) {
//   resultCard.classList.remove("hidden");
//   diseaseTitle.textContent = data.disease;
//   confidenceEl.textContent = data.confidence;

//   // If backend provided a treatment_multi (all languages), prefer showing that according to selectedLang.
//   // Otherwise, fall back to data.treatment (which should be the language requested at predict time).
//   lastResult = data; // ensure lastResult available for setLang / speak

//   if (data.treatment_multi && selectedLang) {
//     // use the language pack if available
//     const pack = data.treatment_multi[selectedLang] || data.treatment_multi["en"] || {};
//     treatmentSummary.textContent = pack.summary || "";
//     treatmentSteps.innerHTML = "";
//     (pack.steps || []).forEach(s => {
//       const li = document.createElement("li");
//       li.textContent = s;
//       treatmentSteps.appendChild(li);
//     });
//   } else {
//     // fallback: single treatment object
//     treatmentSummary.textContent = (data.treatment && data.treatment.summary) || "";
//     treatmentSteps.innerHTML = "";
//     (data.treatment && data.treatment.steps || []).forEach(s => {
//       const li = document.createElement("li");
//       li.textContent = s;
//       treatmentSteps.appendChild(li);
//     });
//   }

//   heatmapImg.src = "data:image/jpeg;base64," + data.gradcam_base64;
//   lastConvEl.textContent = data.last_conv || "-";

//   downloadOverlay.href = "data:image/jpeg;base64," + data.gradcam_base64;
//   downloadOverlay.download = "gradcam.jpg";
// }

// // ======================================================
// // =========== FIXED VOICE SYSTEM =======================
// // ======================================================

// // Load saved preference
// voiceToggle.checked =
//   localStorage.getItem(VOICE_PREF_KEY) === "1" || localStorage.getItem(VOICE_PREF_KEY) === null;

// voiceToggle.addEventListener("change", () => {
//   localStorage.setItem(VOICE_PREF_KEY, voiceToggle.checked ? "1" : "0");
// });

// // STOP all audio
// function stopAllAudio() {
//   try {
//     window.speechSynthesis.cancel();
//   } catch {}

//   if (window.currentAudioObj) {
//     window.currentAudioObj.pause();
//     window.currentAudioObj.src = "";
//     window.currentAudioObj = null;
//   }
// }

// // Build text for speaking
// function buildSpeechText(data) {
//   let parts = [];

//   parts.push(`Disease detected: ${data.disease}.`);
//   parts.push(`Confidence: ${(parseFloat(data.confidence) * 100).toFixed(1)} percent.`);

//   if (data.treatment && data.treatment.summary)
//     parts.push(`Summary: ${data.treatment.summary}.`);
//   else if (data.treatment_multi && data.treatment_multi[selectedLang] && data.treatment_multi[selectedLang].summary)
//     parts.push(`Summary: ${data.treatment_multi[selectedLang].summary}.`);

//   if (data.treatment && data.treatment.steps) {
//     parts.push("Recommended steps:");
//     data.treatment.steps.forEach((s, idx) => {
//       parts.push(`Step ${idx + 1}: ${s}.`);
//     });
//   } else if (data.treatment_multi && data.treatment_multi[selectedLang] && data.treatment_multi[selectedLang].steps) {
//     parts.push("Recommended steps:");
//     data.treatment_multi[selectedLang].steps.forEach((s, idx) => {
//       parts.push(`Step ${idx + 1}: ${s}.`);
//     });
//   }

//   return parts.join(" ");
// }

// // Translate API
// async function translateText(text, lang) {
//   try {
//     const params = new URLSearchParams();
//     params.append("text", text);
//     params.append("target", lang);

//     const res = await fetch("/translate", {
//       method: "POST",
//       body: params,
//       headers: { "Content-Type": "application/x-www-form-urlencoded" }
//     });

//     const js = await res.json();
//     return js.translated || text;
//   } catch {
//     return text;
//   }
// }

// // Server TTS
// async function serverSpeak(text, lang) {
//   stopAllAudio();

//   const params = new URLSearchParams();
//   params.append("text", text);
//   params.append("lang", lang);

//   const res = await fetch("/tts", {
//     method: "POST",
//     body: params,
//     headers: { "Content-Type": "application/x-www-form-urlencoded" }
//   });

//   const blob = await res.blob();
//   const url = URL.createObjectURL(blob);

//   const audio = new Audio(url);
//   window.currentAudioObj = audio;
//   audio.play();
// }

// // Client-side TTS for English only
// function clientSpeak(text, lang) {
//   stopAllAudio();

//   const utter = new SpeechSynthesisUtterance(text);
//   utter.lang = lang;
//   utter.rate = 0.95;

//   window.speechSynthesis.speak(utter);
// }

// // MASTER SPEAK FUNCTION (fixed)
// async function speakResult(result) {
//   if (!result) return;

//   // FIX ✔ Completely turn off voice
//   if (!voiceToggle.checked) {
//     stopAllAudio();
//     return;
//   }

//   stopAllAudio(); // FIX double audio

//   const lang = voiceSelect.value;
//   const englishText = buildSpeechText(result);

//   // Telugu or Hindi → server TTS ONLY
//   if (lang === "te" || lang === "hi") {
//     const translated = await translateText(englishText, lang);
//     return serverSpeak(translated, lang);
//   }

//   // English → browser TTS
//   clientSpeak(englishText, lang);
// }

// speakBtn.addEventListener("click", () => {
//   if (!lastResult) return alert("Analyze an image first.");
//   speakResult(lastResult);
// });

// // ======================================================
// // HISTORY (No Base64 Saved)
// // ======================================================

// function loadHistory() {
//   try {
//     return JSON.parse(localStorage.getItem(LS_KEY)) || [];
//   } catch {
//     return [];
//   }
// }

// function saveHistory(list) {
//   localStorage.setItem(LS_KEY, JSON.stringify(list));
// }

// function addToHistory(entry) {
//   const list = loadHistory();
//   list.unshift(entry);
//   if (list.length > 12) list.pop();
//   saveHistory(list);
//   renderHistory();
// }

// function renderHistory() {
//   const list = loadHistory();
//   historyList.innerHTML = "";

//   if (!list.length) {
//     historyList.innerHTML = "<div class='muted small'>No history yet</div>";
//     return;
//   }

//   list.forEach(item => {
//     const div = document.createElement("div");
//     div.className = "history-item";

//     div.innerHTML = `
//       <div>
//         <strong>${item.name}</strong>
//         <div class="meta">${item.disease} • ${item.confidence}</div>
//       </div>
//       <div>
//         <button class="btn small">View</button>
//       </div>
//     `;

//     div.querySelector("button").onclick = () => {
//       diseaseTitle.textContent = item.disease;
//       confidenceEl.textContent = item.confidence;
//       resultCard.classList.remove("hidden");
//     };

//     historyList.appendChild(div);
//   });
// }

// clearHistoryBtn.addEventListener("click", () => {
//   if (confirm("Clear history?")) {
//     localStorage.removeItem(LS_KEY);
//     renderHistory();
//   }
// });

// renderHistory();

// // ======================================================
// // LANGUAGE SELECTOR (ADDED)
// // ======================================================

// let selectedLang = "en"; // default

// function setLang(lang) {
//   selectedLang = lang;

//   // highlight active button (optional)
//   document.querySelectorAll(".lang-btn").forEach(btn => {
//     btn.classList.remove("active-lang");
//   });
//   const active = document.getElementById("btn-" + lang);
//   if (active) active.classList.add("active-lang");

//   // if result already exists → reload treatment text
//   if (lastResult) {
//     // If backend returned a multi-language pack, apply it.
//     if (lastResult.treatment_multi) {
//       applyLanguage(lastResult);
//     } else {
//       // If no pack is present, we can (optionally) request the server for the other language.
//       // But because /predict now returns treatment_multi, this branch should be rare.
//       // For now, do nothing (treatment shown is what we requested at predict time).
//     }
//   }
// }

// function applyLanguage(result) {
//   if (!result) return;
//   if (!result.treatment_multi) return;

//   const pack = result.treatment_multi[selectedLang] || result.treatment_multi["en"];
//   if (!pack) return;

//   treatmentSummary.textContent = pack.summary || "";

//   treatmentSteps.innerHTML = "";
//   (pack.steps || []).forEach(s => {
//     const li = document.createElement("li");
//     li.textContent = s;
//     treatmentSteps.appendChild(li);
//   });
// }















// ================================================
// ADVANCED UI + FIXED VOICE SYSTEM
// ================================================

// DOM refs
// ================================================
// ADVANCED UI + FIXED VOICE SYSTEM
// (Updated: pesticide debug + fallback rendering)
// ================================================

// // ================================================
// // ADVANCED UI + FIXED VOICE SYSTEM
// // ================================================

// // DOM refs
// const imageInput = document.getElementById('imageInput');
// const previewImg = document.getElementById('previewImg');
// const fileNameEl = document.getElementById('fileName');
// const fileSizeEl = document.getElementById('fileSize');
// const fileResEl = document.getElementById('fileRes');
// const predictBtn = document.getElementById('predictBtn');
// const spinner = document.getElementById('spinner');

// const resultCard = document.getElementById('resultCard');
// const diseaseTitle = document.getElementById('diseaseTitle');
// const confidenceEl = document.getElementById('confidence');
// const treatmentSummary = document.getElementById('treatmentSummary');
// const treatmentSteps = document.getElementById('treatmentSteps');
// const heatmapImg = document.getElementById('heatmapImg');
// const lastConvEl = document.getElementById('lastConv');
// const downloadOverlay = document.getElementById('downloadOverlay');
// const historyList = document.getElementById('historyList');
// const saveToHistoryBtn = document.getElementById('saveToHistoryBtn');
// const clearHistoryBtn = document.getElementById('clearHistoryBtn');

// const speakBtn = document.getElementById('speakBtn');
// const voiceSelect = document.getElementById('voiceSelect');
// const voiceToggle = document.getElementById('voiceToggle');

// let currentUpload = null;
// let lastOverlayBase64 = null;
// let lastResult = null;

// const LS_KEY = "plant_ai_history_v1";
// const VOICE_PREF_KEY = "voice_enabled";

// // ======================================================
// // IMAGE UPLOAD + PREVIEW
// // ======================================================

// const fileDrop = document.getElementById("fileDrop");
// ["dragenter", "dragover"].forEach(ev =>
//   fileDrop.addEventListener(ev, e => {
//     e.preventDefault();
//     fileDrop.classList.add("drag");
//   })
// );

// ["dragleave", "drop"].forEach(ev =>
//   fileDrop.addEventListener(ev, e => {
//     e.preventDefault();
//     fileDrop.classList.remove("drag");
//   })
// );

// fileDrop.addEventListener("drop", e => {
//   const f = e.dataTransfer.files[0];
//   if (f) setFile(f);
// });

// imageInput.addEventListener("change", e => {
//   const f = e.target.files[0];
//   if (f) setFile(f);
// });

// function setFile(file) {
//   currentUpload = file;
//   fileNameEl.textContent = file.name;
//   fileSizeEl.textContent = (file.size / 1024).toFixed(1) + " KB";

//   const reader = new FileReader();
//   reader.onload = () => (previewImg.src = reader.result);
//   reader.readAsDataURL(file);

//   getImageResolution(file)
//     .then(res => {
//       fileResEl.textContent = res.width + "x" + res.height;
//     })
//     .catch(() => (fileResEl.textContent = "—"));

//   predictBtn.disabled = false;
// }

// function getImageResolution(file) {
//   return new Promise((resolve, reject) => {
//     const img = new Image();
//     img.onload = () =>
//       resolve({ width: img.naturalWidth, height: img.naturalHeight });
//     img.onerror = reject;
//     img.src = URL.createObjectURL(file);
//   });
// }

// // ======================================================
// // RUN PREDICTION
// // ======================================================

// predictBtn.addEventListener("click", async () => {
//   if (!currentUpload) return alert("Choose an image first.");

//   predictBtn.disabled = true;
//   spinner.classList.remove("hidden");

//   try {
//     const form = new FormData();
//     form.append("file", currentUpload);
//     // Send currently selected language so backend can also include the "treatment" for that language
//     if (typeof selectedLang !== "undefined") form.append("lang", selectedLang);

//     const res = await fetch("/predict", {
//       method: "POST",
//       body: form
//     });

//     if (!res.ok) {
//       alert("Prediction failed.");
//       return;
//     }

//     const data = await res.json();

//     // showResult will now prefer treatment_multi (if present) and apply selectedLang
//     showResult(data);

//     lastResult = data;
//     lastOverlayBase64 = data.gradcam_base64;

//     addToHistory({
//       ts: Date.now(),
//       name: currentUpload.name,
//       disease: data.disease,
//       confidence: data.confidence
//     });
//   } catch (err) {
//     console.error(err);
//     alert("Prediction error: " + err.message);
//   }

//   spinner.classList.add("hidden");
//   predictBtn.disabled = false;
// });

// function showResult(data) {
//   resultCard.classList.remove("hidden");
//   diseaseTitle.textContent = data.disease;
//   confidenceEl.textContent = data.confidence;

//   // If backend provided a treatment_multi (all languages), prefer showing that according to selectedLang.
//   // Otherwise, fall back to data.treatment (which should be the language requested at predict time).
//   lastResult = data; // ensure lastResult available for setLang / speak

//   if (data.treatment_multi && selectedLang) {
//     // use the language pack if available
//     const pack = data.treatment_multi[selectedLang] || data.treatment_multi["en"] || {};
//     treatmentSummary.textContent = pack.summary || "";
//     treatmentSteps.innerHTML = "";
//     (pack.steps || []).forEach(s => {
//       const li = document.createElement("li");
//       li.textContent = s;
//       treatmentSteps.appendChild(li);
//     });
//   } else {
//     // fallback: single treatment object
//     treatmentSummary.textContent = (data.treatment && data.treatment.summary) || "";
//     treatmentSteps.innerHTML = "";
//     (data.treatment && data.treatment.steps || []).forEach(s => {
//       const li = document.createElement("li");
//       li.textContent = s;
//       treatmentSteps.appendChild(li);
//     });
//   }

//   heatmapImg.src = "data:image/jpeg;base64," + data.gradcam_base64;
//   lastConvEl.textContent = data.last_conv || "-";

//   downloadOverlay.href = "data:image/jpeg;base64," + data.gradcam_base64;
//   downloadOverlay.download = "gradcam.jpg";
// }

// // ======================================================
// // =========== FIXED VOICE SYSTEM =======================
// // ======================================================

// // Load saved preference
// voiceToggle.checked =
//   localStorage.getItem(VOICE_PREF_KEY) === "1" || localStorage.getItem(VOICE_PREF_KEY) === null;

// voiceToggle.addEventListener("change", () => {
//   localStorage.setItem(VOICE_PREF_KEY, voiceToggle.checked ? "1" : "0");
// });

// // STOP all audio
// function stopAllAudio() {
//   try {
//     window.speechSynthesis.cancel();
//   } catch {}

//   if (window.currentAudioObj) {
//     window.currentAudioObj.pause();
//     window.currentAudioObj.src = "";
//     window.currentAudioObj = null;
//   }
// }

// // Build text for speaking
// function buildSpeechText(data) {
//   let parts = [];

//   parts.push(`Disease detected: ${data.disease}.`);
//   parts.push(`Confidence: ${(parseFloat(data.confidence) * 100).toFixed(1)} percent.`);

//   if (data.treatment && data.treatment.summary)
//     parts.push(`Summary: ${data.treatment.summary}.`);
//   else if (data.treatment_multi && data.treatment_multi[selectedLang] && data.treatment_multi[selectedLang].summary)
//     parts.push(`Summary: ${data.treatment_multi[selectedLang].summary}.`);

//   if (data.treatment && data.treatment.steps) {
//     parts.push("Recommended steps:");
//     data.treatment.steps.forEach((s, idx) => {
//       parts.push(`Step ${idx + 1}: ${s}.`);
//     });
//   } else if (data.treatment_multi && data.treatment_multi[selectedLang] && data.treatment_multi[selectedLang].steps) {
//     parts.push("Recommended steps:");
//     data.treatment_multi[selectedLang].steps.forEach((s, idx) => {
//       parts.push(`Step ${idx + 1}: ${s}.`);
//     });
//   }

//   return parts.join(" ");
// }

// // Translate API
// async function translateText(text, lang) {
//   try {
//     const params = new URLSearchParams();
//     params.append("text", text);
//     params.append("target", lang);

//     const res = await fetch("/translate", {
//       method: "POST",
//       body: params,
//       headers: { "Content-Type": "application/x-www-form-urlencoded" }
//     });

//     const js = await res.json();
//     return js.translated || text;
//   } catch {
//     return text;
//   }
// }

// // Server TTS
// async function serverSpeak(text, lang) {
//   stopAllAudio();

//   const params = new URLSearchParams();
//   params.append("text", text);
//   params.append("lang", lang);

//   const res = await fetch("/tts", {
//     method: "POST",
//     body: params,
//     headers: { "Content-Type": "application/x-www-form-urlencoded" }
//   });

//   const blob = await res.blob();
//   const url = URL.createObjectURL(blob);

//   const audio = new Audio(url);
//   window.currentAudioObj = audio;
//   audio.play();
// }

// // Client-side TTS for English only
// function clientSpeak(text, lang) {
//   stopAllAudio();

//   const utter = new SpeechSynthesisUtterance(text);
//   utter.lang = lang;
//   utter.rate = 0.95;

//   window.speechSynthesis.speak(utter);
// }

// // MASTER SPEAK FUNCTION (fixed)
// async function speakResult(result) {
//   if (!result) return;

//   // FIX ✔ Completely turn off voice
//   if (!voiceToggle.checked) {
//     stopAllAudio();
//     return;
//   }

//   stopAllAudio(); // FIX double audio

//   const lang = voiceSelect.value;
//   const englishText = buildSpeechText(result);

//   // Telugu or Hindi → server TTS ONLY
//   if (lang === "te" || lang === "hi") {
//     const translated = await translateText(englishText, lang);
//     return serverSpeak(translated, lang);
//   }

//   // English → browser TTS
//   clientSpeak(englishText, lang);
// }

// speakBtn.addEventListener("click", () => {
//   if (!lastResult) return alert("Analyze an image first.");
//   speakResult(lastResult);
// });

// // ======================================================
// // HISTORY (No Base64 Saved)
// // ======================================================

// function loadHistory() {
//   try {
//     return JSON.parse(localStorage.getItem(LS_KEY)) || [];
//   } catch {
//     return [];
//   }
// }

// function saveHistory(list) {
//   localStorage.setItem(LS_KEY, JSON.stringify(list));
// }

// function addToHistory(entry) {
//   const list = loadHistory();
//   list.unshift(entry);
//   if (list.length > 12) list.pop();
//   saveHistory(list);
//   renderHistory();
// }

// function renderHistory() {
//   const list = loadHistory();
//   historyList.innerHTML = "";

//   if (!list.length) {
//     historyList.innerHTML = "<div class='muted small'>No history yet</div>";
//     return;
//   }

//   list.forEach(item => {
//     const div = document.createElement("div");
//     div.className = "history-item";

//     div.innerHTML = `
//       <div>
//         <strong>${item.name}</strong>
//         <div class="meta">${item.disease} • ${item.confidence}</div>
//       </div>
//       <div>
//         <button class="btn small">View</button>
//       </div>
//     `;

//     div.querySelector("button").onclick = () => {
//       diseaseTitle.textContent = item.disease;
//       confidenceEl.textContent = item.confidence;
//       resultCard.classList.remove("hidden");
//     };

//     historyList.appendChild(div);
//   });
// }

// clearHistoryBtn.addEventListener("click", () => {
//   if (confirm("Clear history?")) {
//     localStorage.removeItem(LS_KEY);
//     renderHistory();
//   }
// });

// renderHistory();

// // ======================================================
// // LANGUAGE SELECTOR (ADDED)
// // ======================================================

// let selectedLang = "en"; // default

// function setLang(lang) {
//   selectedLang = lang;

//   // highlight active button (optional)
//   document.querySelectorAll(".lang-btn").forEach(btn => {
//     btn.classList.remove("active-lang");
//   });
//   const active = document.getElementById("btn-" + lang);
//   if (active) active.classList.add("active-lang");

//   // if result already exists → reload treatment text
//   if (lastResult) {
//     // If backend returned a multi-language pack, apply it.
//     if (lastResult.treatment_multi) {
//       applyLanguage(lastResult);
//     } else {
//       // If no pack is present, we can (optionally) request the server for the other language.
//       // But because /predict now returns treatment_multi, this branch should be rare.
//       // For now, do nothing (treatment shown is what we requested at predict time).
//     }
//   }
// }

// function applyLanguage(result) {
//   if (!result) return;
//   if (!result.treatment_multi) return;

//   const pack = result.treatment_multi[selectedLang] || result.treatment_multi["en"];
//   if (!pack) return;

//   treatmentSummary.textContent = pack.summary || "";

//   treatmentSteps.innerHTML = "";
//   (pack.steps || []).forEach(s => {
//     const li = document.createElement("li");
//     li.textContent = s;
//     treatmentSteps.appendChild(li);
//   });
// }















// ================================================
// ADVANCED UI + FIXED VOICE SYSTEM
// ================================================

// DOM refs
// ================================================
// ADVANCED UI + FIXED VOICE SYSTEM
// (Updated: pesticide debug + fallback rendering)
// ================================================

// ================================================
// ADVANCED UI + FIXED VOICE SYSTEM
// (Updated: pesticide debug + fallback rendering)
// ================================================

// ================================================
// FULL script.js — Plant Disease Detector UI + TTS
// ================================================

// DOM refs
const imageInput = document.getElementById('imageInput');
const previewImg = document.getElementById('previewImg');
const fileNameEl = document.getElementById('fileName');
const fileSizeEl = document.getElementById('fileSize');
const fileResEl = document.getElementById('fileRes');
const predictBtn = document.getElementById('predictBtn');
const spinner = document.getElementById('spinner');

const resultCard = document.getElementById('resultCard');
const diseaseTitle = document.getElementById('diseaseTitle');
const confidenceEl = document.getElementById('confidence');
const treatmentSummary = document.getElementById('treatmentSummary');
const treatmentSteps = document.getElementById('treatmentSteps');
const heatmapImg = document.getElementById('heatmapImg');
const lastConvEl = document.getElementById('lastConv');
const downloadOverlay = document.getElementById('downloadOverlay');
const historyList = document.getElementById('historyList');
const saveToHistoryBtn = document.getElementById('saveToHistoryBtn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');

const speakBtn = document.getElementById('speakBtn');
const voiceSelect = document.getElementById('voiceSelect');
const voiceToggle = document.getElementById('voiceToggle');

let currentUpload = null;
let lastOverlayBase64 = null;
let lastResult = null;

const LS_KEY = "plant_ai_history_v1";
const VOICE_PREF_KEY = "voice_enabled";

// Warm up voices (some browsers only populate after this)
if (window.speechSynthesis && typeof window.speechSynthesis.getVoices === 'function') {
  window.speechSynthesis.getVoices();
}

// ======================================================
// IMAGE UPLOAD + PREVIEW
// ======================================================

const fileDrop = document.getElementById("fileDrop");
["dragenter", "dragover"].forEach(ev =>
  fileDrop.addEventListener(ev, e => {
    e.preventDefault();
    fileDrop.classList.add("drag");
  })
);

["dragleave", "drop"].forEach(ev =>
  fileDrop.addEventListener(ev, e => {
    e.preventDefault();
    fileDrop.classList.remove("drag");
  })
);

fileDrop.addEventListener("drop", e => {
  const f = e.dataTransfer.files[0];
  if (f) setFile(f);
});

imageInput.addEventListener("change", e => {
  const f = e.target.files[0];
  if (f) setFile(f);
});

function setFile(file) {
  currentUpload = file;
  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = (file.size / 1024).toFixed(1) + " KB";

  const reader = new FileReader();
  reader.onload = () => (previewImg.src = reader.result);
  reader.readAsDataURL(file);

  getImageResolution(file)
    .then(res => {
      fileResEl.textContent = res.width + "x" + res.height;
    })
    .catch(() => (fileResEl.textContent = "—"));

  predictBtn.disabled = false;
}

function getImageResolution(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// ======================================================
// RUN PREDICTION
// ======================================================

predictBtn.addEventListener("click", async () => {
  if (!currentUpload) return alert("Choose an image first.");

  predictBtn.disabled = true;
  spinner.classList.remove("hidden");

  try {
    const form = new FormData();
    form.append("file", currentUpload);
    // include selected language so backend may include treatment for that language
    if (typeof selectedLang !== "undefined") form.append("lang", selectedLang);

    const res = await fetch("/predict", {
      method: "POST",
      body: form
    });

    if (!res.ok) {
      alert("Prediction failed.");
      return;
    }

    const data = await res.json();

    // show result
    showResult(data);

    lastResult = data;
    lastOverlayBase64 = data.gradcam_base64;

    addToHistory({
      ts: Date.now(),
      name: currentUpload.name,
      disease: data.disease,
      confidence: data.confidence
    });
  } catch (err) {
    console.error(err);
    alert("Prediction error: " + err.message);
  }

  spinner.classList.add("hidden");
  predictBtn.disabled = false;
});

function showResult(data) {
  resultCard.classList.remove("hidden");
  diseaseTitle.textContent = data.disease;
  confidenceEl.textContent = data.confidence;

  // update lastResult
  lastResult = data;

  // Prefer multi-language pack if available
  if (data.treatment_multi && typeof selectedLang !== 'undefined') {
    const pack = data.treatment_multi[selectedLang] || data.treatment_multi["en"] || {};
    console.log("showResult: using pack (treatment_multi):", pack);

    treatmentSummary.textContent = pack.summary || "";
    treatmentSteps.innerHTML = "";
    (pack.steps || []).forEach(s => {
      const li = document.createElement("li");
      li.textContent = s;
      treatmentSteps.appendChild(li);
    });

    // Pesticides
    const pestEl = document.getElementById("treatmentPesticides");
    if (pestEl) {
      pestEl.innerHTML = "";
      const pests = pack.pesticides || [];
      if (pests.length) {
        pests.forEach(p => {
          const li = document.createElement("li");
          li.textContent = p;
          pestEl.appendChild(li);
        });
      } else {
        const li = document.createElement("li");
        li.textContent = "No pesticides listed.";
        li.style.fontStyle = "italic";
        pestEl.appendChild(li);
      }
    }
  } else {
    // fallback to single treatment object
    const t = (data.treatment || {});
    console.log("showResult: using fallback treatment:", t);

    treatmentSummary.textContent = t.summary || "";
    treatmentSteps.innerHTML = "";
    (t.steps || []).forEach(s => {
      const li = document.createElement("li");
      li.textContent = s;
      treatmentSteps.appendChild(li);
    });

    const pestEl = document.getElementById("treatmentPesticides");
    if (pestEl) {
      pestEl.innerHTML = "";
      const pests = t.pesticides || [];
      if (pests.length) {
        pests.forEach(p => {
          const li = document.createElement("li");
          li.textContent = p;
          pestEl.appendChild(li);
        });
      } else {
        const li = document.createElement("li");
        li.textContent = "No pesticides listed.";
        li.style.fontStyle = "italic";
        pestEl.appendChild(li);
      }
    }
  }

  heatmapImg.src = "data:image/jpeg;base64," + data.gradcam_base64;
  lastConvEl.textContent = data.last_conv || "-";

  downloadOverlay.href = "data:image/jpeg;base64," + data.gradcam_base64;
  downloadOverlay.download = "gradcam.jpg";
}

// ======================================================
// HISTORY (No Base64 Saved)
// ======================================================

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

function addToHistory(entry) {
  const list = loadHistory();
  list.unshift(entry);
  if (list.length > 12) list.pop();
  saveHistory(list);
  renderHistory();
}

function renderHistory() {
  const list = loadHistory();
  historyList.innerHTML = "";

  if (!list.length) {
    historyList.innerHTML = "<div class='muted small'>No history yet</div>";
    return;
  }

  list.forEach(item => {
    const div = document.createElement("div");
    div.className = "history-item";

    div.innerHTML = `
      <div>
        <strong>${item.name}</strong>
        <div class="meta">${item.disease} • ${item.confidence}</div>
      </div>
      <div>
        <button class="btn small">View</button>
      </div>
    `;

    div.querySelector("button").onclick = () => {
      diseaseTitle.textContent = item.disease;
      confidenceEl.textContent = item.confidence;
      resultCard.classList.remove("hidden");
    };

    historyList.appendChild(div);
  });
}

clearHistoryBtn.addEventListener("click", () => {
  if (confirm("Clear history?")) {
    localStorage.removeItem(LS_KEY);
    renderHistory();
  }
});

renderHistory();

// ======================================================
// LANGUAGE SELECTOR
// ======================================================

let selectedLang = "en"; // default

function setLang(lang) {
  selectedLang = lang;

  // highlight active button
  document.querySelectorAll(".lang-btn").forEach(btn => {
    btn.classList.remove("active-lang");
  });
  const active = document.getElementById("btn-" + lang);
  if (active) active.classList.add("active-lang");

  // Auto-sync voice selector
  if (voiceSelect) {
    if (lang === "en") {
      // prefer en (or keep en-IN if user set it earlier)
      if (voiceSelect.value !== "en-IN") voiceSelect.value = "en";
    } else if (lang === "hi") {
      voiceSelect.value = "hi";
    } else if (lang === "te") {
      voiceSelect.value = "te";
    }
  }

  // if result already exists → reload treatment text/pesticides
  if (lastResult) {
    if (lastResult.treatment_multi) {
      applyLanguage(lastResult);
    } else {
      // no multi pack — nothing to change (server returned single-language treatment)
    }
  }
}

function applyLanguage(result) {
  if (!result) return;
  if (!result.treatment_multi) return;

  const pack = result.treatment_multi[selectedLang] || result.treatment_multi["en"];
  if (!pack) return;

  treatmentSummary.textContent = pack.summary || "";

  treatmentSteps.innerHTML = "";
  (pack.steps || []).forEach(s => {
    const li = document.createElement("li");
    li.textContent = s;
    treatmentSteps.appendChild(li);
  });

  // Display pesticides
  const pestEl = document.getElementById("treatmentPesticides");
  if (pestEl) {
    pestEl.innerHTML = "";
    (pack.pesticides || []).forEach(p => {
      const li = document.createElement("li");
      li.textContent = p;
      pestEl.appendChild(li);
    });
  }
}

// ======================================================
// =========== TTS: final browser-first implementation ==========
// ======================================================

// initialize voice toggle preference
voiceToggle.checked = (localStorage.getItem(VOICE_PREF_KEY) === "1") || (localStorage.getItem(VOICE_PREF_KEY) === null);

// STOP all audio
function stopAllAudio() {
  try {
    window.speechSynthesis.cancel();
  } catch (e) {
    // ignore
  }

  if (window.currentAudioObj) {
    try {
      window.currentAudioObj.pause();
      window.currentAudioObj.src = "";
    } catch (e) {}
    window.currentAudioObj = null;
  }
}

// Original fallback builder (keeps English fallback behavior)
function buildSpeechText(data) {
  let parts = [];

  parts.push(`Disease detected: ${data.disease}.`);
  parts.push(`Confidence: ${(parseFloat(data.confidence) * 100).toFixed(1)} percent.`);

  if (data.treatment && data.treatment.summary)
    parts.push(`Summary: ${data.treatment.summary}.`);
  else if (data.treatment_multi && data.treatment_multi[selectedLang] && data.treatment_multi[selectedLang].summary)
    parts.push(`Summary: ${data.treatment_multi[selectedLang].summary}.`);

  if (data.treatment && data.treatment.steps) {
    parts.push("Recommended steps:");
    data.treatment.steps.forEach((s, idx) => {
      parts.push(`Step ${idx + 1}: ${s}.`);
    });
  } else if (data.treatment_multi && data.treatment_multi[selectedLang] && data.treatment_multi[selectedLang].steps) {
    parts.push("Recommended steps:");
    data.treatment_multi[selectedLang].steps.forEach((s, idx) => {
      parts.push(`Step ${idx + 1}: ${s}.`);
    });
  }

  return parts.join(" ");
}

// Build speech text from language pack (includes pesticides)
function buildSpeechTextFromPack(result, langShort) {
  // langShort: "en" | "hi" | "te"
  let textParts = [];

  if (result.treatment_multi && result.treatment_multi[langShort]) {
    const pack = result.treatment_multi[langShort];

    if (pack.summary) textParts.push(pack.summary);

    // Pesticides header (localized)
    if (pack.pesticides && pack.pesticides.length) {
      if (langShort === "en") textParts.push("Recommended pesticides:");
      else if (langShort === "hi") textParts.push("अनुशंसित कीटनाशक/फफूंदनाशी:");
      else if (langShort === "te") textParts.push("సిఫారసు చేసిన మందులు:");

      pack.pesticides.forEach((p, i) => textParts.push(`${i+1}. ${p}`));
    }

    // Steps header (localized)
    if (pack.steps && pack.steps.length) {
      if (langShort === "en") textParts.push("Recommended steps:");
      else if (langShort === "hi") textParts.push("अनुशंसित कदम:");
      else if (langShort === "te") textParts.push("పని దశలు:");

      pack.steps.forEach((s, i) => textParts.push(`Step ${i+1}: ${s}`));
    }

    if (textParts.length) return textParts.join(". ");
  }

  // fallback to older English builder if pack missing
  return buildSpeechText(result);
}

// Translate API (kept safe)
async function translateText(text, lang) {
  try {
    const params = new URLSearchParams();
    params.append("text", text);
    params.append("target", lang);

    const res = await fetch("/translate", {
      method: "POST",
      body: params,
      headers: { "Content-Type": "application/x-www-form-urlencoded" }
    });

    if (!res.ok) {
      console.warn("translateText: non-OK response", res.status);
      return text;
    }

    const js = await res.json();
    return js.translated || text;
  } catch (err) {
    console.warn("translateText error:", err);
    return text;
  }
}

// Server TTS (fallback)
async function serverSpeak(text, lang) {
  stopAllAudio();

  try {
    const params = new URLSearchParams();
    params.append("text", text);
    params.append("lang", lang);

    const res = await fetch("/tts", {
      method: "POST",
      body: params,
      headers: { "Content-Type": "application/x-www-form-urlencoded" }
    });

    if (!res.ok) {
      console.error("serverSpeak: server returned", res.status);
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);

    const audio = new Audio(url);
    window.currentAudioObj = audio;
    audio.onended = () => {
      window.currentAudioObj = null;
      URL.revokeObjectURL(url);
    };
    await audio.play();
  } catch (err) {
    console.error("serverSpeak error:", err);
  }
}

// Client/browser TTS — returns true if queued
function clientSpeak(text, lang) {
  stopAllAudio();

  let utterLang = lang;
  if (lang === "hi") utterLang = "hi-IN";
  if (lang === "te") utterLang = "te-IN";
  if (lang === "en") utterLang = (voiceSelect && voiceSelect.value === "en-IN") ? "en-IN" : "en";

  try {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = utterLang;
    utter.rate = 0.95;

    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length) {
      const prefix = utterLang.split("-")[0].toLowerCase();
      const match = voices.find(v => (v.lang || "").toLowerCase().startsWith(prefix));
      if (match) utter.voice = match;
    }

    utter.onend = () => { window.currentAudioObj = null; };
    window.speechSynthesis.speak(utter);
    console.log("clientSpeak used, lang:", utterLang);
    return true;
  } catch (err) {
    console.warn("clientSpeak failed:", err);
    return false;
  }
}

// MASTER: try browser first; if no voice available fallback to server TTS
async function speakResult(result) {
  if (!result) return;

  if (!voiceToggle.checked) {
    stopAllAudio();
    return;
  }

  stopAllAudio();

  const voiceVal = (voiceSelect && voiceSelect.value) ? voiceSelect.value : selectedLang || "en";
  let shortLang = "en";
  if (voiceVal.startsWith("hi")) shortLang = "hi";
  else if (voiceVal.startsWith("te")) shortLang = "te";

  const textToSpeak = buildSpeechTextFromPack(result, shortLang);
  console.log("speakResult: shortLang=", shortLang, "textToSpeak=", textToSpeak);

  // Try client/browser
  const clientOk = clientSpeak(textToSpeak, shortLang);
  if (clientOk) {
    // If browser has no matching voice, detect and fallback
    const voices = window.speechSynthesis.getVoices() || [];
    const prefix = shortLang;
    const match = voices.find(v => (v.lang || "").toLowerCase().startsWith(prefix));
    if (!match) {
      console.warn("No browser voice matching", prefix, "- falling back to server TTS");
      const translated = await translateText(textToSpeak, shortLang);
      await serverSpeak(translated, shortLang);
    }
    return;
  }

  // Client TTS failed — server fallback
  try {
    const translated = await translateText(textToSpeak, shortLang);
    await serverSpeak(translated, shortLang);
  } catch (err) {
    console.error("speakResult fallback failed:", err);
  }
}

// Speak button: use the updated speakResult
speakBtn.addEventListener("click", () => {
  if (!lastResult) return alert("Analyze an image first.");
  if (!voiceToggle.checked) {
    stopAllAudio();
    return;
  }
  speakResult(lastResult);
});

// Voice toggle behavior: OFF stops audio immediately; ON speaks last result (if present)
voiceToggle.addEventListener("change", async () => {
  const on = voiceToggle.checked;
  localStorage.setItem(VOICE_PREF_KEY, on ? "1" : "0");
  if (!on) {
    stopAllAudio();
  } else {
    if (lastResult) {
      try {
        await speakResult(lastResult);
      } catch (err) {
        console.error("Auto-speak on toggle failed:", err);
      }
    }
  }
});
