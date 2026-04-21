const form = document.getElementById("resumeForm");
const preview = document.getElementById("resumePreview");
const scoreValue = document.getElementById("resumeScore");
const atsStatus = document.getElementById("atsStatus");
const previewNameLabel = document.getElementById("previewNameLabel");
const workspace = document.getElementById("workspace");
const buildTitle = document.getElementById("buildTitle");
const buildText = document.getElementById("buildText");
const buildProgress = document.getElementById("buildProgress");
const buildTimer = document.getElementById("buildTimer");
const requiredChecklist = document.getElementById("requiredChecklist");
const maxFileSize = 3 * 1024 * 1024;
const buildDuration = 20;

const state = {
    experience: [],
    projects: [],
    education: [],
    uploadedFiles: [],
    photoUrl: "",
    buildInterval: null,
    buildSignature: "",
    builtSignature: "",
    isBuilt: false,
    isParallel: false
};

const sampleData = {
    fullName: "Achyuta M S",
    jobTitle: "Frontend Developer",
    email: "achyuta@example.com",
    phone: "+91 98765 43210",
    location: "Mysuru, India",
    portfolio: "https://achyuta.dev",
    linkedin: "https://linkedin.com/in/achyuta-m-s",
    github: "https://github.com/Achyuta07",
    summary: "Frontend developer and BCA student with hands-on experience building responsive web apps, JavaScript interfaces, and IoT projects. Strong foundation in HTML, CSS, JavaScript, Python, and Git, with a focus on clean UI and practical problem solving.",
    skills: "HTML, CSS, JavaScript, React, Python, Java, Git, REST APIs, Responsive Design, IoT",
    certifications: "JavaScript Algorithms and Data Structures\nResponsive Web Design",
    languages: "English\nKannada\nHindi",
    template: "classic",
    accent: "#f97316",
    experience: [
        {
            role: "Web Developer Intern",
            company: "ABC Technologies",
            start: "Jan 2026",
            end: "Apr 2026",
            details: "Built responsive landing pages using HTML, CSS, and JavaScript\nImproved mobile layout performance and accessibility\nCollaborated with a small team using Git and GitHub"
        }
    ],
    projects: [
        {
            name: "Kind Hearts Website",
            tech: "HTML, CSS, JavaScript",
            link: "https://merry-banoffee-8ecc86.netlify.app/",
            details: "Created a responsive website with clear sections and polished UI\nPublished the project on Netlify and maintained source code on GitHub"
        },
        {
            name: "Resume Builder",
            tech: "HTML, CSS, JavaScript",
            link: "",
            details: "Developed a live resume preview with dynamic applicant sections\nAdded printable layout, local saving, and ATS readiness score"
        }
    ],
    education: [
        {
            degree: "Bachelor of Computer Applications",
            school: "University of Mysuru",
            year: "2026",
            result: "In progress"
        }
    ]
};

const storageKey = "resume-builder-data-v1";

function createEntry(type, values = {}) {
    const template = document.getElementById(`${type === "projects" ? "project" : type}Template`);
    const entry = template.content.firstElementChild.cloneNode(true);
    Object.entries(values).forEach(([key, value]) => {
        const field = entry.querySelector(`[data-field="${key}"]`);
        if (field) field.value = value;
    });

    entry.querySelector(".remove-entry").addEventListener("click", () => {
        entry.remove();
        syncAndRender();
    });

    entry.querySelectorAll("input, textarea").forEach((field) => {
        field.addEventListener("input", syncAndRender);
    });

    const target = {
        experience: "experienceEntries",
        projects: "projectEntries",
        education: "educationEntries"
    }[type];

    document.getElementById(target).appendChild(entry);
    syncAndRender();
}

function getField(name) {
    return form.elements[name]?.value.trim() || "";
}

function setField(name, value) {
    if (form.elements[name]) {
        form.elements[name].value = value || "";
    }
}

function getEntries(type) {
    const containerId = {
        experience: "experienceEntries",
        projects: "projectEntries",
        education: "educationEntries"
    }[type];

    return Array.from(document.getElementById(containerId).querySelectorAll("[data-entry]")).map((entry) => {
        const item = {};
        entry.querySelectorAll("[data-field]").forEach((field) => {
            item[field.dataset.field] = field.value.trim();
        });
        return item;
    });
}

function splitList(value) {
    return value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
}

function bulletList(value) {
    return value
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean);
}

function setText(selector, value, fallback) {
    const element = document.querySelector(selector);
    element.textContent = value || fallback;
}

function renderList(containerId, items) {
    const container = document.getElementById(containerId);
    container.innerHTML = "";
    items.forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        container.appendChild(li);
    });
}

function formatFileSize(bytes) {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileKind(file) {
    if (file.type.startsWith("image/")) return "IMG";
    if (file.type === "application/pdf") return "PDF";
    if (file.name.toLowerCase().endsWith(".doc") || file.name.toLowerCase().endsWith(".docx")) return "DOC";
    return "FILE";
}

function showUploadMessage(message, isSuccess = false) {
    const element = document.getElementById("uploadMessage");
    element.textContent = message;
    element.classList.toggle("success", isSuccess);
}

function renderUploads() {
    const list = document.getElementById("uploadedFiles");
    const previewDocs = document.getElementById("previewDocuments");
    const previewPhoto = document.getElementById("previewPhoto");

    list.innerHTML = "";
    previewDocs.innerHTML = "";

    previewPhoto.src = state.photoUrl || "";
    previewPhoto.classList.toggle("has-photo", Boolean(state.photoUrl));

    state.uploadedFiles.forEach((fileData, index) => {
        const item = document.createElement("div");
        item.className = "file-item";

        const thumb = fileData.url && fileData.type.startsWith("image/")
            ? `<img class="file-thumb" src="${fileData.url}" alt="">`
            : `<span class="file-icon">${escapeHtml(fileData.kind)}</span>`;

        item.innerHTML = `
            ${thumb}
            <div>
                <div class="file-name">${escapeHtml(fileData.name)}</div>
                <div class="file-meta">${escapeHtml(fileData.kind)} - ${formatFileSize(fileData.size)}</div>
            </div>
            <button class="file-remove" type="button" title="Remove file" data-file-index="${index}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.4 5 12.6 12.6-1.4 1.4L5 6.4 6.4 5Zm12.6 1.4L6.4 19 5 17.6 17.6 5 19 6.4Z"/></svg>
            </button>
        `;

        list.appendChild(item);

        const li = document.createElement("li");
        li.textContent = `${fileData.name} (${formatFileSize(fileData.size)})`;
        previewDocs.appendChild(li);
    });

    list.querySelectorAll(".file-remove").forEach((button) => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.fileIndex);
            const [removed] = state.uploadedFiles.splice(index, 1);
            if (removed?.url) URL.revokeObjectURL(removed.url);
            renderUploads();
            showUploadMessage("File removed.", true);
        });
    });
}

function addFiles(files, mode) {
    const accepted = [];
    const rejected = [];

    Array.from(files).forEach((file) => {
        if (file.size > maxFileSize) {
            rejected.push(file.name);
            return;
        }

        const url = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
        const fileData = {
            name: file.name,
            size: file.size,
            type: file.type || "unknown",
            kind: fileKind(file),
            url
        };

        if (mode === "photo") {
            if (!file.type.startsWith("image/")) {
                rejected.push(file.name);
                if (url) URL.revokeObjectURL(url);
                return;
            }

            if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
            state.photoUrl = url;
            accepted.push(file.name);
        } else {
            state.uploadedFiles.push(fileData);
            accepted.push(file.name);
        }
    });

    renderUploads();

    if (rejected.length) {
        showUploadMessage(`Some files were not added. Maximum allowed size is 3 MB: ${rejected.join(", ")}`);
    } else if (accepted.length) {
        showUploadMessage(`${accepted.length} file${accepted.length === 1 ? "" : "s"} added successfully.`, true);
    }
}

function clearUploads() {
    if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    state.uploadedFiles.forEach((file) => {
        if (file.url) URL.revokeObjectURL(file.url);
    });
    state.photoUrl = "";
    state.uploadedFiles = [];
    document.getElementById("photoUpload").value = "";
    document.getElementById("documentUpload").value = "";
    renderUploads();
    showUploadMessage("");
}

function setWorkspaceMode(mode) {
    workspace.classList.remove("submission-mode", "resume-mode", "parallel-mode");
    workspace.classList.add(`${mode}-mode`);
}

function renderContact(data) {
    const contact = document.getElementById("previewContact");
    const items = [data.email, data.phone, data.location, data.portfolio, data.linkedin, data.github].filter(Boolean);
    contact.innerHTML = "";
    items.forEach((item) => {
        const span = document.createElement("span");
        span.textContent = item.replace(/^https?:\/\//, "");
        contact.appendChild(span);
    });
}

function renderDetailItems(containerId, items, type) {
    const container = document.getElementById(containerId);
    container.innerHTML = "";

    items.filter((item) => Object.values(item).some(Boolean)).forEach((item) => {
        const wrapper = document.createElement("div");
        wrapper.className = "resume-item";

        if (type === "experience") {
            wrapper.innerHTML = `
                <div class="item-row"><strong>${escapeHtml(item.role || "Role")}</strong><span>${escapeHtml([item.start, item.end].filter(Boolean).join(" - "))}</span></div>
                <div class="item-sub">${escapeHtml(item.company || "Company")}</div>
                ${renderBullets(item.details)}
            `;
        }

        if (type === "projects") {
            wrapper.innerHTML = `
                <div class="item-row"><strong>${escapeHtml(item.name || "Project")}</strong><span>${escapeHtml(item.tech || "")}</span></div>
                ${item.link ? `<div class="item-sub">${escapeHtml(item.link.replace(/^https?:\/\//, ""))}</div>` : ""}
                ${renderBullets(item.details)}
            `;
        }

        if (type === "education") {
            wrapper.innerHTML = `
                <div class="item-row"><strong>${escapeHtml(item.degree || "Degree")}</strong><span>${escapeHtml(item.year || "")}</span></div>
                <div class="item-sub">${escapeHtml(item.school || "Institution")}</div>
                ${item.result ? `<p>${escapeHtml(item.result)}</p>` : ""}
            `;
        }

        container.appendChild(wrapper);
    });
}

function renderBullets(value = "") {
    const bullets = bulletList(value);
    if (!bullets.length) return "";
    return `<ul>${bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function escapeHtml(value = "") {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function currentData() {
    return {
        fullName: getField("fullName"),
        jobTitle: getField("jobTitle"),
        email: getField("email"),
        phone: getField("phone"),
        location: getField("location"),
        portfolio: getField("portfolio"),
        linkedin: getField("linkedin"),
        github: getField("github"),
        summary: getField("summary"),
        skills: getField("skills"),
        certifications: getField("certifications"),
        languages: getField("languages"),
        template: getField("template") || "classic",
        accent: form.elements.accent.value,
        experience: getEntries("experience"),
        projects: getEntries("projects"),
        education: getEntries("education")
    };
}

function getRequirements(data) {
    const hasExperience = data.experience.some((item) => item.role && item.company && bulletList(item.details).length >= 2);
    const hasProject = data.projects.some((item) => item.name && item.tech && bulletList(item.details).length >= 2);

    return [
        { label: "Full name added", done: Boolean(data.fullName) },
        { label: "Target job title added", done: Boolean(data.jobTitle) },
        { label: "Email or phone added", done: Boolean(data.email || data.phone) },
        { label: "Location added", done: Boolean(data.location) },
        { label: "Professional summary has at least 80 characters", done: data.summary.length >= 80 },
        { label: "At least 6 skills added", done: splitList(data.skills).length >= 6 },
        { label: "Education includes degree and institution", done: data.education.some((item) => item.degree && item.school) },
        { label: "Experience or project has at least 2 bullet points", done: hasExperience || hasProject }
    ];
}

function renderRequirements(requirements) {
    requiredChecklist.innerHTML = "";
    requirements.forEach((item) => {
        const li = document.createElement("li");
        li.className = item.done ? "done" : "";
        li.textContent = item.label;
        requiredChecklist.appendChild(li);
    });
}

function resumeSignature(data) {
    return JSON.stringify({
        fullName: data.fullName,
        jobTitle: data.jobTitle,
        email: data.email,
        phone: data.phone,
        location: data.location,
        portfolio: data.portfolio,
        linkedin: data.linkedin,
        github: data.github,
        summary: data.summary,
        skills: data.skills,
        certifications: data.certifications,
        languages: data.languages,
        template: data.template,
        accent: data.accent,
        experience: data.experience,
        projects: data.projects,
        education: data.education
    });
}

function stopBuild() {
    if (state.buildInterval) {
        clearInterval(state.buildInterval);
        state.buildInterval = null;
    }
    state.buildSignature = "";
}

function resetSubmissionStatus(requirements) {
    stopBuild();
    state.isBuilt = false;
    state.builtSignature = "";
    buildTitle.textContent = "Submit all details";
    buildText.textContent = "The resume will be generated only after the required information is complete.";
    buildTimer.textContent = "Waiting for details";
    buildProgress.style.width = "0%";
    renderRequirements(requirements);
    setWorkspaceMode("submission");
}

function completeBuild(signature) {
    stopBuild();
    state.isBuilt = true;
    state.builtSignature = signature;
    buildTitle.textContent = "Resume generated";
    buildText.textContent = "Your ATS style resume is ready.";
    buildTimer.textContent = "Build complete";
    buildProgress.style.width = "100%";
    previewNameLabel.textContent = "Your generated resume";
    atsStatus.textContent = "ATS style ready";
    atsStatus.parentElement.classList.add("ready");
    setWorkspaceMode("resume");
}

function startBuild(signature, requirements) {
    if (state.buildInterval && state.buildSignature === signature) return;

    stopBuild();
    state.buildSignature = signature;
    state.isBuilt = false;
    setWorkspaceMode("submission");
    renderRequirements(requirements);
    buildTitle.textContent = "Building resume";
    buildText.textContent = "Creating a clean ATS style resume that works for company applications.";
    buildProgress.style.width = "0%";

    let elapsed = 0;
    buildTimer.textContent = `${buildDuration} seconds remaining`;

    state.buildInterval = setInterval(() => {
        elapsed += 1;
        const percent = Math.min(100, Math.round((elapsed / buildDuration) * 100));
        const remaining = Math.max(0, buildDuration - elapsed);
        buildProgress.style.width = `${percent}%`;
        buildTimer.textContent = remaining ? `${remaining} seconds remaining` : "Finishing resume";

        if (elapsed >= buildDuration) {
            completeBuild(signature);
        }
    }, 1000);
}

function updateResumeFlow(data) {
    const requirements = getRequirements(data);
    const isComplete = requirements.every((item) => item.done);
    const signature = resumeSignature(data);

    renderRequirements(requirements);

    if (state.isParallel) {
        stopBuild();
        state.isBuilt = true;
        state.builtSignature = signature;
        setWorkspaceMode("parallel");
        previewNameLabel.textContent = data.fullName ? `${data.fullName}'s resume` : "Generated resume";
        return;
    }

    if (!isComplete) {
        resetSubmissionStatus(requirements);
        return;
    }

    if (state.isBuilt && state.builtSignature === signature) {
        setWorkspaceMode("resume");
        return;
    }

    startBuild(signature, requirements);
}

function syncAndRender() {
    const data = currentData();

    setText('[data-preview="fullName"]', data.fullName, "Your Name");
    setText('[data-preview="jobTitle"]', data.jobTitle, "Target Job Title");
    setText('[data-preview="summary"]', data.summary, "A focused professional summary will appear here.");

    previewNameLabel.textContent = data.fullName ? `${data.fullName}'s resume` : "Untitled resume";
    renderContact(data);
    renderList("previewSkills", splitList(data.skills));
    renderList("previewCertifications", splitList(data.certifications));
    renderList("previewLanguages", splitList(data.languages));
    renderDetailItems("previewExperience", data.experience, "experience");
    renderDetailItems("previewProjects", data.projects, "projects");
    renderDetailItems("previewEducation", data.education, "education");
    renderUploads();

    preview.className = `resume-sheet template-${data.template}`;
    document.documentElement.style.setProperty("--accent", data.accent);
    document.documentElement.style.setProperty("--accent-dark", shadeColor(data.accent, -28));

    updateScore(data);
    updateResumeFlow(data);
    localStorage.setItem(storageKey, JSON.stringify(data));
}

function updateScore(data) {
    const checks = [
        Boolean(data.fullName),
        Boolean(data.email || data.phone),
        Boolean(data.jobTitle),
        data.summary.length >= 80,
        splitList(data.skills).length >= 6,
        data.experience.some((item) => item.role || item.company || item.details),
        data.projects.some((item) => item.name || item.details),
        data.education.some((item) => item.degree || item.school),
        bulletList(data.experience.map((item) => item.details).join("\n")).length >= 2,
        Boolean(data.linkedin || data.github || data.portfolio)
    ];

    const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    scoreValue.textContent = score;
    atsStatus.textContent = score >= 80 ? "Job ready" : score >= 50 ? "Almost ready" : "Needs details";
    atsStatus.parentElement.classList.toggle("ready", score >= 80);
}

function shadeColor(hex, percent) {
    const number = parseInt(hex.replace("#", ""), 16);
    const amount = Math.round(2.55 * percent);
    const red = Math.max(0, Math.min(255, (number >> 16) + amount));
    const green = Math.max(0, Math.min(255, ((number >> 8) & 0x00ff) + amount));
    const blue = Math.max(0, Math.min(255, (number & 0x0000ff) + amount));
    return `#${(0x1000000 + red * 0x10000 + green * 0x100 + blue).toString(16).slice(1)}`;
}

function loadData(data) {
    Object.entries(data).forEach(([key, value]) => {
        if (!Array.isArray(value)) setField(key, value);
    });

    ["experienceEntries", "projectEntries", "educationEntries"].forEach((id) => {
        document.getElementById(id).innerHTML = "";
    });

    (data.experience || []).forEach((item) => createEntry("experience", item));
    (data.projects || []).forEach((item) => createEntry("projects", item));
    (data.education || []).forEach((item) => createEntry("education", item));

    if (!data.experience?.length) createEntry("experience");
    if (!data.projects?.length) createEntry("projects");
    if (!data.education?.length) createEntry("education");

    syncAndRender();
}

function suggestSkills() {
    const title = getField("jobTitle").toLowerCase();
    const base = ["Communication", "Problem Solving", "Teamwork", "Git"];
    const suggestions = title.includes("data")
        ? ["Python", "SQL", "Excel", "Power BI", "Data Cleaning", "Statistics"]
        : title.includes("ai") || title.includes("machine")
            ? ["Python", "Machine Learning", "Pandas", "NumPy", "Model Evaluation", "Data Visualization"]
            : ["HTML", "CSS", "JavaScript", "React", "Responsive Design", "REST APIs"];

    form.elements.skills.value = [...new Set([...suggestions, ...base])].join(", ");
    syncAndRender();
}

document.querySelectorAll(".add-entry").forEach((button) => {
    button.addEventListener("click", () => createEntry(button.dataset.target));
});

form.addEventListener("input", syncAndRender);
form.addEventListener("change", syncAndRender);

document.getElementById("loadSample").addEventListener("click", () => {
    state.isParallel = false;
    stopBuild();
    loadData(sampleData);
});
document.getElementById("suggestSkills").addEventListener("click", suggestSkills);
document.getElementById("printResume").addEventListener("click", () => {
    if (!state.isBuilt && !state.isParallel) {
        alert("Please complete the details and wait for the resume to generate before printing.");
        return;
    }
    window.print();
});
document.getElementById("editResume").addEventListener("click", () => {
    state.isParallel = true;
    syncAndRender();
});
document.getElementById("photoUpload").addEventListener("change", (event) => {
    addFiles(event.target.files, "photo");
    event.target.value = "";
});
document.getElementById("documentUpload").addEventListener("change", (event) => {
    addFiles(event.target.files, "documents");
    event.target.value = "";
});

document.getElementById("clearForm").addEventListener("click", () => {
    if (!confirm("Clear all resume details?")) return;
    localStorage.removeItem(storageKey);
    form.reset();
    clearUploads();
    state.isParallel = false;
    stopBuild();
    loadData({ experience: [{}], projects: [{}], education: [{}], accent: "#f97316", template: "classic" });
});

const savedData = localStorage.getItem(storageKey);
if (savedData) {
    loadData(JSON.parse(savedData));
} else {
    loadData({ experience: [{}], projects: [{}], education: [{}], accent: "#f97316", template: "classic" });
}
