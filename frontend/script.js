
const form = document.getElementById("transcription-form");
const audioInput = document.getElementById("audio-file");
const fileName = document.getElementById("file-name");
const languageSelect = document.getElementById("language");
const transcribeButton = document.getElementById("transcribe-button");
const message = document.getElementById("message");
const resultSection = document.getElementById("result-section");
const transcriptElement = document.getElementById("transcript");
const copyButton = document.getElementById("copy-button");

// Override the backend when running a development deployment, if needed.
const API_BASE_URL = (
    window.BHASHASTUDY_API_BASE_URL || "https://bhashastudy.onrender.com"
).replace(/\/$/, "");
const API_URL = `${API_BASE_URL}/api/transcribe`;
const NOTES_API_URL = `${API_BASE_URL}/api/notes`;
const QUIZ_API_URL = `${API_BASE_URL}/api/quiz`;
const notesSection = document.getElementById("notes-section");
const notesStyle = document.getElementById("notes-style");
const generateNotesButton = document.getElementById("generate-notes-button");
const notesMessage = document.getElementById("notes-message");
const notesResult = document.getElementById("notes-result");
const notesOutput = document.getElementById("notes-output");
const copyNotesButton = document.getElementById("copy-notes-button");
const downloadNotesButton = document.getElementById("download-notes-button");
const notesTranscriptInput = document.getElementById("notes-transcript-input");
const quizSection = document.getElementById("quiz-section");
const quizCount = document.getElementById("quiz-count");
const generateQuizButton = document.getElementById("generate-quiz-button");
const quizMessage = document.getElementById("quiz-message");
const quizForm = document.getElementById("quiz-form");
const quizQuestions = document.getElementById("quiz-questions");
const quizScore = document.getElementById("quiz-score");
let activeQuiz = [];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const allowedExtensions = [".m4a", ".wav", ".mp3", ".flac", ".ogg"];

audioInput.addEventListener("change", () => {
    const file = audioInput.files[0];

    fileName.textContent = file ? file.name : "No file selected";
    message.textContent = "";
    message.className = "message";
    resultSection.hidden = true;
    notesSection.hidden = true;
    notesResult.hidden = true;
    notesTranscriptInput.value = "";
    resetQuiz();
    quizSection.hidden = true;
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const file = audioInput.files[0];

    if (!file) {
        showMessage("Please choose an audio file first.", "error");
        return;
    }

    const extension = "." + file.name.split(".").pop().toLowerCase();

    if (!allowedExtensions.includes(extension)) {
        showMessage("Please select a supported audio file.", "error");
        return;
    }

    if (file.size === 0) {
        showMessage("The selected audio file is empty.", "error");
        return;
    }

    if (file.size > MAX_FILE_SIZE) {
        showMessage("The file exceeds the 10 MB limit.", "error");
        return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("language", languageSelect.value);

    transcribeButton.disabled = true;
    transcribeButton.textContent = "Transcribing...";
    resultSection.hidden = true;
    notesSection.hidden = true;
    notesResult.hidden = true;
    resetQuiz();
    quizSection.hidden = true;
    showMessage("Uploading audio and generating your transcript...", "");

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            body: formData,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                data.detail || `Request failed (${response.status}).`
            );
        }

        transcriptElement.textContent = data.transcript || "";
        resultSection.hidden = false;
        notesSection.hidden = !(data.transcript || "").trim();
        notesResult.hidden = true;
        notesMessage.textContent = "";
        notesTranscriptInput.value = (data.transcript || "").slice(0, 30000);
        quizSection.hidden = !(data.transcript || "").trim();
        showMessage("Transcription completed successfully.", "success");
    } catch (error) {
        showMessage(
            error.message.includes("Failed to fetch")
                ? "Cannot connect to BhashaStudy. Make sure the backend is running."
                : error.message,
            "error"
        );
    } finally {
        transcribeButton.disabled = false;
        transcribeButton.innerHTML =
            'Transcribe audio <span aria-hidden="true">→</span>';
    }
});

copyButton.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(transcriptElement.textContent);
        showMessage("Transcript copied to clipboard.", "success");
    } catch {
        showMessage(
            "Copy was blocked by the browser. Select the transcript and copy it manually.",
            "error"
        );
    }
});

function showMessage(text, type) {
    message.textContent = text;
    message.className = type ? `message ${type}` : "message";
}


generateNotesButton.addEventListener("click", async () => {
    const transcript = notesTranscriptInput.value.trim();
    if (transcript.length < 30 || transcript.length > 30000) {
        showNotesMessage("Provide a transcript between 30 and 30,000 characters.", "error");
        return;
    }
    generateNotesButton.disabled = true;
    generateNotesButton.textContent = "Generating notes...";
    notesResult.hidden = true;
    showNotesMessage("Creating notes from your transcript...", "");
    try {
        const response = await fetch(NOTES_API_URL, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({transcript, style: notesStyle.value}),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(
                typeof data.detail === "string"
                    ? data.detail
                    : "Study notes are unavailable. Check that the development backend is running."
            );
        }
        // Render as plain text so model output cannot inject HTML.
        notesOutput.textContent = data.notes || "";
        notesResult.hidden = false;
        showNotesMessage("Your study notes are ready.", "success");
    } catch (error) {
        showNotesMessage(
            error instanceof TypeError
                ? "Cannot reach the notes API. Please try again later."
                : error.message,
            "error"
        );
    } finally {
        generateNotesButton.disabled = false;
        generateNotesButton.innerHTML =
            'Generate study notes <span aria-hidden="true">→</span>';
    }
});

// Do not leave stale generated notes visible after the source or format changes.
for (const control of [notesTranscriptInput, notesStyle]) {
    control.addEventListener("input", () => {
        notesResult.hidden = true;
        notesOutput.textContent = "";
        notesMessage.textContent = "";
        notesMessage.className = "message";
    });
}

copyNotesButton.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(notesOutput.textContent);
        showNotesMessage("Study notes copied to clipboard.", "success");
    } catch {
        showNotesMessage("Copy was blocked. Select and copy the notes manually.", "error");
    }
});

function showNotesMessage(text, type) {
    notesMessage.textContent = text;
    notesMessage.className = type ? `message ${type}` : "message";
}

downloadNotesButton.addEventListener("click", () => {
    const notes = notesOutput.textContent.trim();
    if (!notes) {
        showNotesMessage("Generate notes before downloading.", "error");
        return;
    }
    const blob = new Blob([notes + "\n"], {type: "text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "bhashastudy-" + notesStyle.value + "-notes.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
});


function resetQuiz() {
    activeQuiz = [];
    quizQuestions.replaceChildren();
    quizForm.hidden = true;
    document.getElementById("grade-quiz-button").disabled = false;
    quizScore.hidden = true;
    quizScore.textContent = "";
    quizMessage.textContent = "";
    quizMessage.className = "message";
}

function quizStatus(text, type) {
    quizMessage.textContent = text;
    quizMessage.className = type ? `message ${type}` : "message";
}

generateQuizButton.addEventListener("click", async () => {
    const transcript = notesTranscriptInput.value.trim();
    if (transcript.length < 30 || transcript.length > 30000) {
        quizStatus("Review the transcript first (30–30,000 characters).", "error");
        return;
    }
    resetQuiz();
    generateQuizButton.disabled = true;
    generateQuizButton.textContent = "Generating quiz...";
    quizStatus("Preparing questions from your lecture...", "");
    try {
        const response = await fetch(QUIZ_API_URL, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({transcript, count: Number(quizCount.value)}),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(typeof data.detail === "string" ? data.detail : "Quiz generation failed.");
        }
        if (!Array.isArray(data.questions) || !data.questions.length) {
            throw new Error("The quiz service returned no questions.");
        }
        activeQuiz = data.questions;
        renderQuiz();
        quizForm.hidden = false;
        quizStatus("Your quiz is ready. Select one answer per question.", "success");
    } catch (error) {
        quizStatus(error instanceof TypeError ? "Cannot connect to the quiz API." : error.message, "error");
    } finally {
        generateQuizButton.disabled = false;
        generateQuizButton.textContent = "Generate practice quiz →";
    }
});

function renderQuiz() {
    quizQuestions.replaceChildren();
    activeQuiz.forEach((item, index) => {
        const fieldset = document.createElement("fieldset");
        fieldset.className = "quiz-question";
        const legend = document.createElement("legend");
        legend.textContent = `${index + 1}. ${item.question}`;
        fieldset.appendChild(legend);
        item.options.forEach((option, optionIndex) => {
            const label = document.createElement("label");
            label.className = "quiz-option";
            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = `quiz-q-${index}`;
            radio.value = String(optionIndex);
            label.append(radio, document.createTextNode(" " + option));
            fieldset.appendChild(label);
        });
        quizQuestions.appendChild(fieldset);
    });
}

quizForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!activeQuiz.length) return;
    let correct = 0;
    activeQuiz.forEach((question, index) => {
        const selected = quizForm.querySelector(
            `input[name="quiz-q-${index}"]:checked`
        );
        const isCorrect = selected && Number(selected.value) === question.correct_index;
        if (isCorrect) correct++;
        const fieldset = quizQuestions.children[index];
        const feedback = document.createElement("p");
        feedback.className = "quiz-feedback";
        feedback.textContent = `${isCorrect ? "Correct" : "Not correct"} — Answer: ${question.options[question.correct_index]}. ${question.explanation}`;
        const previous = fieldset.querySelector(".quiz-feedback");
        if (previous) previous.remove();
        fieldset.appendChild(feedback);
        fieldset.querySelectorAll("input").forEach(input => input.disabled = true);
    });
    quizScore.textContent = `Your score: ${correct} / ${activeQuiz.length}`;
    quizScore.hidden = false;
    document.getElementById("grade-quiz-button").disabled = true;
});

quizCount.addEventListener("change", resetQuiz);
notesTranscriptInput.addEventListener("input", resetQuiz);
