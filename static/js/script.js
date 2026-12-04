const loginScreen = document.getElementById("loginScreen");
const mainApp = document.getElementById("mainApp");

const loginForm = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");

const navTabs = document.querySelectorAll(".nav-tab");
const pages = document.querySelectorAll(".page");
const indicator = document.querySelector(".tab-indicator");

const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

const fileInput = document.getElementById("fileInput");

const autocompleteContainer = document.getElementById("autocompleteContainer");
const correctionContainer = document.getElementById("correctionContainer");

const keywordContainer = document.getElementById("keywordContainer");
const similarContainer = document.getElementById("similarContainer");

let documents = JSON.parse(
    localStorage.getItem("accioDocuments") || "[]"
);

let searchHistory = JSON.parse(
    localStorage.getItem("accioHistory") || "[]"
);

let currentResults = [];
let autocompleteTimer;


// LOGIN

loginForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const username = usernameInput.value.trim();

    if (!username) return;

    localStorage.setItem("accioUser", username);

    openWorkspace(username);

});


function openWorkspace(username) {

    loginScreen.classList.add("hidden");
    mainApp.classList.remove("hidden");

    document.getElementById("profileName").textContent = username;

    renderDocuments();
    renderHistory();

}


// RESTORE LOGIN

const savedUser = localStorage.getItem("accioUser");

if (savedUser) {
    openWorkspace(savedUser);
}


// LOGOUT

document.getElementById("logoutButton").addEventListener(
    "click",
    function() {

        localStorage.removeItem("accioUser");

        mainApp.classList.add("hidden");
        loginScreen.classList.remove("hidden");

    }
);


// NAVIGATION ANIMATIONS

function moveIndicator(tab) {

    const tabRect = tab.getBoundingClientRect();
    const navRect = tab.parentElement.getBoundingClientRect();

    indicator.style.width = tabRect.width + "px";

    indicator.style.left =
        (tabRect.left - navRect.left) + "px";

}


function changePage(pageId, selectedTab) {

    navTabs.forEach(tab => {
        tab.classList.remove("active");
    });

    selectedTab.classList.add("active");

    pages.forEach(page => {
        page.classList.remove("active-page");
    });

    const selectedPage = document.getElementById(pageId);

    void selectedPage.offsetWidth;

    selectedPage.classList.add("active-page");

    moveIndicator(selectedTab);

}


navTabs.forEach(tab => {

    tab.addEventListener("click", function() {

        changePage(tab.dataset.page, tab);

    });

});


window.addEventListener("load", function() {

    const activeTab = document.querySelector(".nav-tab.active");

    if (activeTab) moveIndicator(activeTab);

});


window.addEventListener("resize", function() {

    const activeTab = document.querySelector(".nav-tab.active");

    if (activeTab) moveIndicator(activeTab);

});


// UPLOAD DOCUMENTS

fileInput.addEventListener("change", async function() {

    const files = Array.from(fileInput.files);

    if (files.length === 0) return;

    const formData = new FormData();

    files.forEach(file => {
        formData.append("files", file);
    });

    try {

        const response = await fetch("/api/upload", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Upload failed.");
        }

        data.uploaded.forEach(filename => {

            documents = documents.filter(
                doc => doc.name !== filename
            );

            documents.push({
                id: Date.now() + Math.random(),
                name: filename,
                content: ""
            });

        });

        saveDocuments();
        renderDocuments();

        alert(
            data.uploaded.length +
            " document(s) uploaded successfully!"
        );

        if (data.errors.length > 0) {
            alert(data.errors.join("\n"));
        }

    } catch (error) {

        alert("Upload error: " + error.message);

    }

    fileInput.value = "";

});


// SAVE DOCUMENT LIST IN BROWSER STORAGE

function saveDocuments() {

    localStorage.setItem(
        "accioDocuments",
        JSON.stringify(documents)
    );

}


// DISPLAY DOCUMENTS

function renderDocuments() {

    const documentList = document.getElementById("documentList");

    document.getElementById("documentCount").textContent =
        documents.length + " documents";

    if (documents.length === 0) {

        documentList.innerHTML = `
            <div class="empty-state">
                <div>▤</div>
                <h3>Your library is waiting.</h3>
                <p>Upload a document to get started.</p>
            </div>
        `;

        return;

    }

    documentList.innerHTML = "";

    documents.forEach(doc => {

        const card = document.createElement("div");
        card.className = "document-card";

        const icon = document.createElement("div");
        icon.className = "document-icon";
        icon.textContent = "TXT";

        const details = document.createElement("div");

        const title = document.createElement("h3");
        title.textContent = doc.name;

        const description = document.createElement("p");
        description.textContent = "TXT document";

        details.appendChild(title);
        details.appendChild(description);

        card.appendChild(icon);
        card.appendChild(details);

        documentList.appendChild(card);

    });

}


// AUTOCOMPLETE

searchInput.addEventListener("input", function() {

    clearTimeout(autocompleteTimer);

    const prefix = searchInput.value.trim();

    correctionContainer.classList.add("hidden");

    if (!prefix) {

        autocompleteContainer.classList.add("hidden");
        return;

    }

    autocompleteTimer = setTimeout(async function() {

        try {

            const response = await fetch(
                "/api/suggestions?q=" + encodeURIComponent(prefix)
            );

            const data = await response.json();

            showAutocomplete(data.suggestions || []);

        } catch (error) {

            console.error("Autocomplete error:", error);

        }

    }, 200);

});


function showAutocomplete(suggestions) {

    autocompleteContainer.innerHTML = "";

    if (suggestions.length === 0) {

        autocompleteContainer.classList.add("hidden");
        return;

    }

    suggestions.forEach(word => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "autocomplete-item";
        button.textContent = "⌕  " + word;

        button.addEventListener("click", function() {

            const words = searchInput.value.split(/\s+/);

            words[words.length - 1] = word;

            searchInput.value = words.join(" ") + " ";

            autocompleteContainer.classList.add("hidden");

            searchInput.focus();

        });

        autocompleteContainer.appendChild(button);

    });

    autocompleteContainer.classList.remove("hidden");

}


// HIDE AUTOCOMPLETE WHEN CLICKING OUTSIDE

document.addEventListener("click", function(event) {

    if (
        !autocompleteContainer.contains(event.target) &&
        event.target !== searchInput
    ) {

        autocompleteContainer.classList.add("hidden");

    }

});


// SEARCH DOCUMENTS

async function searchDocuments() {

    const query = searchInput.value.trim();

    if (!query) {
        alert("Please enter a search query.");
        return;
    }

    autocompleteContainer.classList.add("hidden");
    correctionContainer.classList.add("hidden");

    try {

        const response = await fetch("/api/search", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                query: query
            })

        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Search failed.");
        }

        currentResults = data.results;

        displayResults();

        saveSearch(query);

        const homeTab = document.querySelector(
            '[data-page="homePage"]'
        );

        changePage("homePage", homeTab);

        // CHECK SPELLING IF NO RESULTS

        if (currentResults.length === 0) {
            await checkSpelling(query);
        }

    } catch (error) {

        alert("Search error: " + error.message);

    }

}


searchButton.addEventListener("click", searchDocuments);


searchInput.addEventListener("keydown", function(event) {

    if (event.key === "Enter") {

        event.preventDefault();

        searchDocuments();

    }

});


// DID YOU MEAN?

async function checkSpelling(query) {

    try {

        const response = await fetch(
            "/api/correction?q=" + encodeURIComponent(query)
        );

        const data = await response.json();

        if (!data.suggestion) return;

        correctionContainer.innerHTML = "";

        const text = document.createElement("span");
        text.textContent = "Did you mean: ";

        const suggestionButton = document.createElement("button");

        suggestionButton.type = "button";
        suggestionButton.className = "correction-button";
        suggestionButton.textContent = data.suggestion + "?";

        suggestionButton.addEventListener("click", function() {

            searchInput.value = data.suggestion;

            searchDocuments();

        });

        correctionContainer.appendChild(text);
        correctionContainer.appendChild(suggestionButton);

        correctionContainer.classList.remove("hidden");

    } catch (error) {

        console.error("Spelling correction error:", error);

    }

}


// DISPLAY RESULTS

function displayResults() {

    const container = document.getElementById("resultsContainer");

    document.getElementById("resultCount").textContent =
        currentResults.length + " results";

    if (currentResults.length === 0) {

        container.innerHTML = `
            <div class="empty-state">
                <div>⌕</div>
                <h3>No matching documents found.</h3>
                <p>Try another search query.</p>
            </div>
        `;

        return;

    }

    container.innerHTML = "";

    currentResults.forEach(result => {

        const card = document.createElement("div");
        card.className = "result-item";
        card.style.cursor = "pointer";

        const title = document.createElement("h3");
        title.textContent = "✧ " + result.name;

        const queryWords = searchInput.value
            .toLowerCase()
            .split(/\s+/)
            .filter(word => word.length > 0);

        const paragraphs = result.content
            .split(/\n+/)
            .filter(p => p.trim().length > 0);

        let bestParagraph = result.snippet || "";
        let bestScore = 0;

        paragraphs.forEach(paragraph => {

            const text = paragraph.toLowerCase();

            const score = queryWords.filter(word =>
                text.includes(word)
            ).length;

            if (score > bestScore) {

                bestScore = score;
                bestParagraph = paragraph;

            }

        });

        const paragraph = document.createElement("p");

        addHighlightedText(
            paragraph,
            bestParagraph,
            queryWords
        );

        const meta = document.createElement("div");
        meta.className = "result-meta";

        meta.textContent =
            "Relevance score: " +
            Math.round(result.score * 100) + "%";

        const hint = document.createElement("small");
        hint.textContent = "Click to view full document →";

        card.appendChild(title);
        card.appendChild(paragraph);
        card.appendChild(meta);
        card.appendChild(hint);

        card.addEventListener("click", function() {

            openDocumentViewer(result);

        });

        container.appendChild(card);

    });

}


// HIGHLIGHT SEARCH WORDS

function addHighlightedText(element, text, words) {

    const validWords = words
        .filter(word => word.length > 0)
        .sort((a, b) => b.length - a.length);

    if (validWords.length === 0) {

        element.textContent = text;
        return;

    }

    const escapedWords = validWords.map(word =>
        word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );

    const regex = new RegExp(
        "(" + escapedWords.join("|") + ")",
        "gi"
    );

    const parts = text.split(regex);

    parts.forEach(part => {

        if (validWords.some(word =>
            word.toLowerCase() === part.toLowerCase()
        )) {

            const mark = document.createElement("mark");
            mark.textContent = part;

            element.appendChild(mark);

        } else {

            element.appendChild(
                document.createTextNode(part)
            );

        }

    });

}


// SEARCH HISTORY

function saveSearch(query) {

    searchHistory.unshift(query);

    searchHistory = [...new Set(searchHistory)].slice(0, 15);

    localStorage.setItem(
        "accioHistory",
        JSON.stringify(searchHistory)
    );

    renderHistory();

}


function renderHistory() {

    const historyList = document.getElementById("historyList");

    if (searchHistory.length === 0) {

        historyList.innerHTML = `
            <div class="empty-state">
                <div>◷</div>
                <h3>No searches yet.</h3>
                <p>Your recent searches will appear here.</p>
            </div>
        `;

        return;

    }

    historyList.innerHTML = "";

    searchHistory.forEach(query => {

        const entry = document.createElement("div");
        entry.className = "history-entry";

        const icon = document.createElement("span");
        icon.textContent = "⌕";

        const text = document.createElement("p");
        text.textContent = query;

        entry.appendChild(icon);
        entry.appendChild(text);

        entry.addEventListener("click", function() {

            searchInput.value = query;
            searchDocuments();

        });

        entry.style.cursor = "pointer";

        historyList.appendChild(entry);

    });

}


// CLEAR HISTORY

document.getElementById("clearHistory").addEventListener(
    "click",
    function() {

        searchHistory = [];

        localStorage.removeItem("accioHistory");

        renderHistory();

    }
);


// DOCUMENT VIEWER

async function openDocumentViewer(result) {

    const viewer = document.getElementById("documentViewer");

    const title = document.getElementById("viewerTitle");
    const content = document.getElementById("viewerContent");

    title.textContent = result.name;

    const queryWords = searchInput.value
        .trim()
        .split(/\s+/)
        .filter(word => word.length > 0);

    content.textContent = "";

    const escapedWords = queryWords.map(word =>
        word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );

    if (escapedWords.length === 0) {

        content.textContent = result.content;

    } else {

        const regex = new RegExp(
            "(" + escapedWords.join("|") + ")",
            "gi"
        );

        const parts = result.content.split(regex);

        parts.forEach(part => {

            const isMatch = queryWords.some(word =>
                word.toLowerCase() === part.toLowerCase()
            );

            if (isMatch) {

                const mark = document.createElement("mark");
                mark.textContent = part;

                content.appendChild(mark);

            } else {

                content.appendChild(
                    document.createTextNode(part)
                );

            }

        });

    }

    viewer.classList.remove("hidden");

    // LOAD TOP KEYWORDS AND SIMILAR DOCUMENTS

    await loadKeywords(result.name);
    await loadSimilarDocuments(result.name);

}


// TOP KEYWORDS

async function loadKeywords(documentName) {

    keywordContainer.innerHTML = "<p>Loading keywords...</p>";

    try {

        const response = await fetch(
            "/api/keywords?name=" + encodeURIComponent(documentName)
        );

        const data = await response.json();

        keywordContainer.innerHTML = "";

        if (!data.keywords || data.keywords.length === 0) {

            keywordContainer.textContent = "No keywords available.";
            return;

        }

        data.keywords.forEach(item => {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "keyword-chip";
            button.textContent = item.word;

            button.title = "Search for " + item.word;

            button.addEventListener("click", function() {

                document.getElementById("documentViewer")
                    .classList.add("hidden");

                searchInput.value = item.word;

                searchDocuments();

            });

            keywordContainer.appendChild(button);

        });

    } catch (error) {

        keywordContainer.textContent = "Could not load keywords.";

        console.error(error);

    }

}


// SIMILAR DOCUMENTS

async function loadSimilarDocuments(documentName) {

    similarContainer.innerHTML = "<p>Finding related documents...</p>";

    try {

        const response = await fetch(
            "/api/similar?name=" + encodeURIComponent(documentName)
        );

        const data = await response.json();

        similarContainer.innerHTML = "";

        if (!data.similar || data.similar.length === 0) {

            similarContainer.textContent =
                "No similar documents found yet.";

            return;

        }

        data.similar.forEach(item => {

            const card = document.createElement("div");

            card.className = "similar-item";

            const name = document.createElement("h4");
            name.textContent = "▤ " + item.name;

            const score = document.createElement("p");

            score.textContent =
                Math.round(item.score * 100) +
                "% similarity";

            card.appendChild(name);
            card.appendChild(score);

            similarContainer.appendChild(card);

        });

    } catch (error) {

        similarContainer.textContent =
            "Could not load similar documents.";

        console.error(error);

    }

}


// CLOSE DOCUMENT VIEWER

function closeDocumentViewer() {

    document.getElementById("documentViewer")
        .classList.add("hidden");

}


document.getElementById("closeViewer").addEventListener(
    "click",
    closeDocumentViewer
);


// CLOSE VIEWER WHEN CLICKING OUTSIDE

document.getElementById("documentViewer").addEventListener(
    "click",
    function(event) {

        if (event.target.id === "documentViewer") {
            closeDocumentViewer();
        }

    }
);


// KEYBOARD SHORTCUTS

document.addEventListener("keydown", function(event) {

    // ESCAPE CLOSES DOCUMENT VIEWER

    if (event.key === "Escape") {

        closeDocumentViewer();

        autocompleteContainer.classList.add("hidden");

    }

    // SLASH FOCUSES SEARCH BAR

    if (
        event.key === "/" &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
    ) {

        event.preventDefault();

        if (mainApp.classList.contains("hidden")) return;

        const homeTab = document.querySelector(
            '[data-page="homePage"]'
        );

        changePage("homePage", homeTab);

        searchInput.focus();

    }

});