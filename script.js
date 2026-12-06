/* ========================================
   01. THEME SETTINGS
======================================== */

const themeToggle = document.getElementById("themeToggle");
const THEME_KEY = "techStudioTheme";

// 테마 적용
function applyTheme(theme) {

    document.body.dataset.theme = theme;

    const isDark = theme === "dark";

    themeToggle.textContent = isDark ? "☀" : "☾";

    themeToggle.title = isDark
        ? "라이트 모드로 변경"
        : "다크 모드로 변경";

    themeToggle.setAttribute(
        "aria-label",
        themeToggle.title
    );
}

// 저장된 테마 불러오기
function loadTheme() {

    try {

        const savedTheme = localStorage.getItem(THEME_KEY);

        applyTheme(
            savedTheme === "dark" ? "dark" : "light"
        );

    } catch (error) {

        applyTheme("light");

    }
}

// 테마 전환
themeToggle.addEventListener("click", () => {

    const currentTheme = document.body.dataset.theme;

    const nextTheme = currentTheme === "dark"
        ? "light"
        : "dark";

    applyTheme(nextTheme);

    try {

        localStorage.setItem(THEME_KEY, nextTheme);

    } catch (error) {

        console.warn("테마 설정을 저장하지 못했습니다.");

    }

});

// 페이지 실행 시 테마 불러오기
loadTheme();

/* ========================================
   02. CANVAS & EDITOR STATE
======================================== */

const canvas = document.getElementById("previewCanvas");
const ctx = canvas.getContext("2d");

const textInput = document.getElementById("textInput");
const fontSize = document.getElementById("fontSize");
const textColor = document.getElementById("textColor");
const textX = document.getElementById("textX");
const textY = document.getElementById("textY");
const backgroundColor = document.getElementById("backgroundColor");

const statusMessage = document.getElementById("statusMessage");

const state = {
    text: textInput.value,
    fontSize: Number(fontSize.value),
    textColor: textColor.value,
    textX: Number(textX.value),
    textY: Number(textY.value),

    // 다중 텍스트 관리
    texts: [
        {
            id: 1,
            text: textInput.value,
            fontSize: Number(fontSize.value),
            textColor: textColor.value,
            textX: Number(textX.value),
            textY: Number(textY.value)
        }
    ],

    selectedTextId: 1,

    backgroundColor: backgroundColor.value,
    ratio: "1:1",
    image: null,
    imageScale: 100,
    imageX: 50,
    imageY: 50,
};

// ========================================
// 사용자 템플릿 관리
// ========================================

const TEMPLATE_KEY = "techStudioTemplates";

const saveTemplateBtn = document.getElementById("saveTemplate");
const templateListEl = document.getElementById("templateList");

let userTemplates = [];
let selectedTemplateId = null;


/* ========================================
   03. STATUS MESSAGE
======================================== */

function showStatus(message, type = "") {

    statusMessage.textContent = message;
    statusMessage.className = type;

}


/* ========================================
   04. CANVAS RENDERING
======================================== */

function renderCanvas() {

    const width = canvas.width;
    const height = canvas.height;

    // 기존 화면 초기화
    ctx.clearRect(0, 0, width, height);

    // 배경색 적용
    ctx.fillStyle = state.backgroundColor;
    ctx.fillRect(0, 0, width, height);

    // 이미지 합성
    if (state.image) {

        const image = state.image;

        const scale = Math.max(
            width / image.naturalWidth,
            height / image.naturalHeight
        );

        const zoom = (state.imageScale ?? 100) / 100;

        const imageWidth = image.naturalWidth * scale * zoom;
        const imageHeight = image.naturalHeight * scale * zoom;

        const imageX = width * (state.imageX ?? 50) / 100
                    - imageWidth / 2;

        const imageY = height * (state.imageY ?? 50) / 100
                    - imageHeight / 2;

        ctx.drawImage(
            image,
            imageX,
            imageY,
            imageWidth,
            imageHeight
        );

    }

    // 텍스트 스타일
    ctx.font = `bold ${state.fontSize}px "Malgun Gothic", sans-serif`;
    ctx.fillStyle = state.textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // 텍스트 위치 계산
    const x = width * state.textX / 100;
    const y = height * state.textY / 100;

    // 텍스트 출력
    // 텍스트 출력 및 자동 줄바꿈
const maxWidth = width * 0.9;
const lineHeight = state.fontSize * 1.3;
const lines = [];

// Enter 줄바꿈 처리
const paragraphs = state.text.split(/\r?\n/);

paragraphs.forEach(paragraph => {
    let line = "";

    // 긴 문구 자동 줄바꿈
    for (const char of paragraph) {
        const testLine = line + char;

        if (ctx.measureText(testLine).width > maxWidth && line) {
            lines.push(line);
            line = char;
        } else {
            line = testLine;
        }
    }

    lines.push(line);
});

// 여러 줄의 중앙 위치 계산
const startY = y - ((lines.length - 1) * lineHeight) / 2;

// 줄별 텍스트 출력
lines.forEach((line, index) => {
    ctx.fillText(line, x, startY + index * lineHeight);
});

}


/* ========================================
   05. TEXT EDITING
======================================== */

function updateEditor() {

    state.text = textInput.value;
    state.fontSize = Number(fontSize.value);
    state.textColor = textColor.value;
    state.textX = Number(textX.value);
    state.textY = Number(textY.value);
    state.backgroundColor = backgroundColor.value;

    // 현재 설정값 표시
    document.getElementById("fontSizeValue").textContent =
        `${state.fontSize} px`;

    document.getElementById("textXValue").textContent =
        `${state.textX}%`;

    document.getElementById("textYValue").textContent =
        `${state.textY}%`;

    // 숫자 입력창 동기화
    syncNumberInputs();

    // 실시간 미리보기 갱신
    renderCanvas();

    showStatus("편집 내용이 반영되었습니다.", "success");

}


// 입력값 변경 감지
[
    textInput,
    fontSize,
    textColor,
    textX,
    textY,
    backgroundColor
].forEach(element => {

    element.addEventListener("input", updateEditor);

});


// 최초 실행
renderCanvas();

showStatus("편집 준비가 완료되었습니다.", "success");

/* ========================================
   06. IMAGE UPLOAD
======================================== */

const imageUpload = document.getElementById("imageUpload");
const removeImage = document.getElementById("removeImage");

let imageRequestId = 0;

imageUpload.addEventListener("change", () => {

    const file = imageUpload.files[0];

    if (!file) return;

    const requestId = ++imageRequestId;

    imageUpload.value = "";

    // 지원 파일 형식 검증
    const allowedTypes = [
        "image/png",
        "image/jpeg"
    ];

    if (!allowedTypes.includes(file.type)) {

        showStatus(
            "PNG 또는 JPEG 이미지 파일만 사용할 수 있습니다.",
            "error"
        );

        return;

    }

    // 파일 크기 제한: 10MB
    if (file.size > 10 * 1024 * 1024) {

        showStatus(
            "이미지 파일은 10MB 이하만 사용할 수 있습니다.",
            "error"
        );

        return;

    }

    const image = new Image();
    const imageUrl = URL.createObjectURL(file);

    image.onload = () => {

        URL.revokeObjectURL(imageUrl);

        if (requestId !== imageRequestId) return;

        // 정상적으로 읽은 경우에만 기존 이미지 교체
        state.image = image;

        renderCanvas();

        showStatus(
            "이미지가 정상적으로 추가되었습니다.",
            "success"
        );

    };

    image.onerror = () => {

        URL.revokeObjectURL(imageUrl);

        if (requestId !== imageRequestId) return;

        showStatus(
            "이미지를 읽을 수 없습니다. 기존 작업은 유지됩니다.",
            "error"
        );

    };

    image.src = imageUrl;

});


/* ========================================
   07. REMOVE IMAGE
======================================== */

removeImage.addEventListener("click", () => {

    imageRequestId++;

    state.image = null;
    imageUpload.value = "";

    renderCanvas();

    showStatus(
        "이미지가 제거되었습니다.",
        "success"
    );

});

/* ========================================
   08. CANVAS RATIO
======================================== */

const ratioButtons = document.querySelectorAll(".ratio-btn");
const canvasSize = document.getElementById("canvasSize");

const ratioSizes = {
    "1:1": { width: 1080, height: 1080 },
    "4:5": { width: 1080, height: 1350 },
    "9:16": { width: 1080, height: 1920 }
};

function changeRatio(ratio) {

    const size = ratioSizes[ratio];

    if (!size) return;

    state.ratio = ratio;

    canvas.width = size.width;
    canvas.height = size.height;

    ratioButtons.forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.ratio === ratio
        );

    });

    canvasSize.textContent =
        `${size.width} × ${size.height} px`;

    renderCanvas();

    showStatus(
        `화면 비율이 ${ratio}로 변경되었습니다.`,
        "success"
    );

}

ratioButtons.forEach(button => {

    button.addEventListener("click", () => {

        changeRatio(button.dataset.ratio);

    });

});

/* ========================================
   09. IMAGE DOWNLOAD
======================================== */

const downloadImage = document.getElementById("downloadImage");

downloadImage.addEventListener("click", () => {

    canvas.toBlob(blob => {

        if (!blob) {

            showStatus(
                "이미지 저장에 실패했습니다.",
                "error"
            );

            return;

        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        const ratioName = state.ratio.replace(":", "x");

        link.href = url;
        link.download =
            `TECH-STUDIO_${ratioName}_${Date.now()}.png`;

        document.body.appendChild(link);

        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

        showStatus(
            "이미지 다운로드가 완료되었습니다.",
            "success"
        );

    }, "image/png");

});

/* ========================================
   10. DEFAULT TEMPLATES
======================================== */

const defaultTemplates = {

    study: {
        text: "What is Zero Trust?",
        fontSize: 64,
        textColor: "#ffffff",
        backgroundColor: "#1e40af",
        textX: 50,
        textY: 50
    },

    command: {
        text: "sudo apt update",
        fontSize: 64,
        textColor: "#6ee7b7",
        backgroundColor: "#102e28",
        textX: 50,
        textY: 50
    },

    error: {
        text: "Error & Solution",
        fontSize: 64,
        textColor: "#fca5a5",
        backgroundColor: "#45252b",
        textX: 50,
        textY: 50
    },

    project: {
        text: "My Tech Project",
        fontSize: 64,
        textColor: "#ddd6fe",
        backgroundColor: "#30254f",
        textX: 50,
        textY: 50
    },

    award: {
        text: "Achievement Unlocked!",
        fontSize: 64,
        textColor: "#fde68a",
        backgroundColor: "#403820",
        textX: 50,
        textY: 50
    },

    community: {
        text: "Let's Study Together!",
        fontSize: 64,
        textColor: "#1e40af",
        backgroundColor: "#dbeafe",
        textX: 50,
        textY: 50
    }

};


/* ========================================
   11. APPLY DEFAULT TEMPLATE
======================================== */

function applyTemplate(templateName) {


    const template = defaultTemplates[templateName];

    if (!template) return;

    textInput.value = template.text;
    fontSize.value = template.fontSize;
    textColor.value = template.textColor;
    backgroundColor.value = template.backgroundColor;
    textX.value = template.textX;
    textY.value = template.textY;

    updateEditor();

    showStatus(
        `${templateName.toUpperCase()} 템플릿이 적용되었습니다.`,
        "success"
    );

}


document.querySelectorAll("[data-template]").forEach(button => {

    button.addEventListener("click", () => {

        applyTemplate(
            button.dataset.template.toLowerCase()
        );

    });

});

// 사용자 템플릿 목록 표시
function renderUserTemplates() {

    templateListEl.replaceChildren();

    if (userTemplates.length === 0) {
        const message = document.createElement("p");
        message.className = "empty-message";
        message.textContent = "저장된 템플릿이 없습니다.";
        templateListEl.appendChild(message);
        return;
    }

    userTemplates.forEach((template) => {

        // 템플릿 전체 영역
        const row = document.createElement("div");
        row.className = "user-template-row";

        // 불러오기 버튼
        const button = document.createElement("button");

        button.className = "user-template-item";
        button.textContent = template.name;
        button.dataset.id = template.id;

        button.addEventListener("click", () => {
            loadUserTemplate(template.id);
        });

        // 수정 버튼
        const editBtn = document.createElement("button");

        editBtn.className = "template-edit-btn";
        editBtn.textContent = "✎";
        editBtn.title = "템플릿 수정";
        editBtn.setAttribute("aria-label", "템플릿 수정");

        editBtn.addEventListener("click", () => {
            updateUserTemplate(template.id);
        });

        // 삭제 버튼
        const deleteBtn = document.createElement("button");

        deleteBtn.className = "template-delete-btn";
        deleteBtn.textContent = "×";
        deleteBtn.title = "템플릿 삭제";
        deleteBtn.setAttribute("aria-label", "템플릿 삭제");

        deleteBtn.addEventListener("click", () => {
            deleteUserTemplate(template.id);
        });

        row.appendChild(button);
        row.appendChild(editBtn);
        row.appendChild(deleteBtn);

        templateListEl.appendChild(row);

    });
}

// 사용자 템플릿 수정
function updateUserTemplate(id) {

    const template = userTemplates.find(
        item => item.id === id
    );

    if (!template) return;

    if (!confirm(
        `"${template.name}" 템플릿을 현재 작업 내용으로 수정하시겠습니까?`
    )) return;

    const name = prompt(
        "템플릿 이름을 입력하세요.",
        template.name
    );

    if (name === null) return;

    if (!name.trim()) {
        showStatus("템플릿 이름을 입력해주세요.", "error");
        return;
    }

    try {

        let imageData = null;

        if (state.image) {

            const tempCanvas = document.createElement("canvas");

            tempCanvas.width = state.image.naturalWidth;
            tempCanvas.height = state.image.naturalHeight;

            const tempCtx = tempCanvas.getContext("2d");

            tempCtx.drawImage(state.image, 0, 0);

            imageData = tempCanvas.toDataURL("image/png");
        }

        const updatedTemplate = {

            ...template,

            id: template.id,
            name: name.trim(),

            text: state.text,
            fontSize: state.fontSize,
            textColor: state.textColor,
            textX: state.textX,
            textY: state.textY,
            backgroundColor: state.backgroundColor,
            ratio: state.ratio,

            imageScale: state.imageScale,
            imageX: state.imageX,
            imageY: state.imageY,

            image: imageData

        };

        const nextTemplates = userTemplates.map(
            item => item.id === id ? updatedTemplate : item
        );

        localStorage.setItem(
            TEMPLATE_KEY,
            JSON.stringify(nextTemplates)
        );

        userTemplates = nextTemplates;

        renderUserTemplates();

        showStatus("템플릿이 수정되었습니다.", "success");

    } catch (error) {

        showStatus("템플릿을 수정하지 못했습니다.", "error");

    }
}


// 사용자 템플릿 삭제
function deleteUserTemplate(id) {

    const template = userTemplates.find(
        item => item.id === id
    );

    if (!template) return;

    if (!confirm(
        `"${template.name}" 템플릿을 삭제하시겠습니까?`
    )) return;

    try {

        const nextTemplates = userTemplates.filter(
            item => item.id !== id
        );

        localStorage.setItem(
            TEMPLATE_KEY,
            JSON.stringify(nextTemplates)
        );

        userTemplates = nextTemplates;

        if (selectedTemplateId === id) {
            selectedTemplateId = null;
        }

        renderUserTemplates();

        showStatus("템플릿이 삭제되었습니다.", "success");

    } catch (error) {

        showStatus("템플릿을 삭제하지 못했습니다.", "error");

    }
}

// 사용자 템플릿 불러오기
async function loadUserTemplate(id) {

    const template = userTemplates.find(
        item => item.id === id
    );

    if (!template) return;

    try {

        // 저장된 이미지 복원
        let restoredImage = null;

        if (template.image) {
            restoredImage = new Image();
            restoredImage.src = template.image;
            await restoredImage.decode();
        }

        // 선택한 템플릿 ID 저장
        selectedTemplateId = template.id;

        // 편집 설정 복원
        textInput.value = template.text;
        fontSize.value = template.fontSize;
        textColor.value = template.textColor;
        textX.value = template.textX;
        textY.value = template.textY;
        backgroundColor.value = template.backgroundColor;

        // 이미지 및 화면 비율 복원
        state.image = restoredImage;
        state.ratio = template.ratio;

        // 이미지 크기 및 위치 복원
        state.imageScale = template.imageScale ?? 100;
        state.imageX = template.imageX ?? 50;
        state.imageY = template.imageY ?? 50;

        // 이미지 슬라이더 값 복원
        imageScaleInput.value = state.imageScale;
        imageXInput.value = state.imageX;
        imageYInput.value = state.imageY;

        // 이미지 설정값 및 미리보기 갱신
        updateImageTransform();

        // 편집 화면 갱신
        updateEditor();
        showStatus(
            `${template.name} 템플릿을 불러왔습니다.`,
            "success"
        );

    } catch (error) {

        showStatus(
            "템플릿을 불러오지 못했습니다.",
            "error"
        );

        console.error(error);

    }
}


// 사용자 템플릿 저장
saveTemplateBtn.addEventListener("click", () => {

    const name = prompt("템플릿 이름을 입력하세요.");

    if (name === null) return;

    if (!name.trim()) {
        alert("템플릿 이름을 입력해주세요.");
        return;
    }

    try {

        // 이미지 저장용 데이터 변환
        let imageData = null;

        if (state.image) {

            const tempCanvas = document.createElement("canvas");

            tempCanvas.width = state.image.naturalWidth;
            tempCanvas.height = state.image.naturalHeight;

            const tempCtx = tempCanvas.getContext("2d");

            tempCtx.drawImage(state.image, 0, 0);

            imageData = tempCanvas.toDataURL("image/png");
        }

        const template = {

            id: crypto.randomUUID(),
            name: name.trim(),

            text: state.text,
            fontSize: state.fontSize,
            textColor: state.textColor,
            textX: state.textX,
            textY: state.textY,
            backgroundColor: state.backgroundColor,
            ratio: state.ratio,

            imageScale: state.imageScale,
            imageX: state.imageX,
            imageY: state.imageY,

            image: imageData

        };

        const nextTemplates = [...userTemplates, template];

        localStorage.setItem(
            TEMPLATE_KEY,
            JSON.stringify(nextTemplates)
        );

        userTemplates = nextTemplates;

        renderUserTemplates();

        alert("템플릿이 저장되었습니다.");

    } catch (error) {

        alert("템플릿을 저장하지 못했습니다. 이미지 용량 등을 확인해주세요.");

        console.error(error);

    }

});


// 저장된 템플릿 목록 복원
try {

    const savedTemplates = localStorage.getItem(TEMPLATE_KEY);

    if (savedTemplates) {
        const parsed = JSON.parse(savedTemplates);

        if (Array.isArray(parsed)) {
            userTemplates = parsed;
        }
    }

} catch (error) {

    console.error("템플릿 목록을 불러오지 못했습니다.", error);

}

renderUserTemplates();

// ========================================
// JSON 내보내기
// ========================================

const exportJsonBtn = document.getElementById("exportJson");
const importJsonBtn = document.getElementById("importJson");
const jsonFileInput = document.getElementById("jsonFile");

exportJsonBtn.addEventListener("click", () => {

    if (userTemplates.length === 0) {
        showStatus("내보낼 템플릿이 없습니다.", "error");
        return;
    }

    try {

        const jsonData = JSON.stringify(userTemplates, null, 2);

        const blob = new Blob(
            [jsonData],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "tech-studio-templates.json";

        document.body.appendChild(link);

        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        showStatus(
            "템플릿을 JSON 파일로 내보냈습니다.",
            "success"
        );

    } catch (error) {

        showStatus(
            "JSON 파일 내보내기에 실패했습니다.",
            "error"
        );

    }

});

// ========================================
// JSON 템플릿 데이터 유효성 검증
// ========================================

function validateTemplateData(data) {

    // 배열인지 확인
    if (!Array.isArray(data)) {
        return false;
    }

    const ids = new Set();

    for (const template of data) {

        // 객체인지 확인
        if (!template || typeof template !== "object") {
            return false;
        }

        // 필수 문자열 검사
        if (
            typeof template.id !== "string" ||
            !template.id.trim() ||
            typeof template.name !== "string" ||
            !template.name.trim() ||
            typeof template.text !== "string"
        ) {
            return false;
        }

        // 고유 ID 중복 검사
        if (ids.has(template.id)) {
            return false;
        }

        ids.add(template.id);

        // 글자 크기 검사
        if (
            !Number.isFinite(template.fontSize) ||
            template.fontSize <= 0 ||
            template.fontSize > Number(fontSize.max) ||
            template.fontSize < Number(fontSize.min)
        ) {
            return false;
        }

        // 글자 위치 검사
        if (
            !Number.isFinite(template.textX) ||
            !Number.isFinite(template.textY) ||
            template.textX < 0 ||
            template.textX > 100 ||
            template.textY < 0 ||
            template.textY > 100
        ) {
            return false;
        }

        // 색상 형식 검사
        const colorPattern = /^#[0-9a-fA-F]{6}$/;

        if (
            typeof template.textColor !== "string" ||
            typeof template.backgroundColor !== "string" ||
            !colorPattern.test(template.textColor) ||
            !colorPattern.test(template.backgroundColor)
        ) {
            return false;
        }

        // 이미지 비율 검사
        if (!["1:1", "4:5", "9:16"].includes(template.ratio)) {
            return false;
        }

        // 이미지 데이터 형식 검사
        if (
            template.image !== null &&
            (
                typeof template.image !== "string" ||
                !/^data:image\/(png|jpeg);base64,/.test(template.image)
            )
        ) {
            return false;
        }

    }

    return true;

}

// JSON 가져오기 버튼 클릭
importJsonBtn.addEventListener("click", () => {
    jsonFileInput.value = "";
    jsonFileInput.click();
});
// JSON 파일 가져오기 및 복원
jsonFileInput.addEventListener("change", async () => {

    const file = jsonFileInput.files[0];

    if (!file) return;

    try {

        // JSON 파일 읽기
        const fileText = await file.text();

        // JSON 데이터 변환
        const data = JSON.parse(fileText);

        // 데이터 유효성 검사
        if (!validateTemplateData(data)) {
            showStatus(
                "필수 항목이 누락되었거나 잘못된 데이터입니다.",
                "error"
            );
            return;
        }

        // 기존 템플릿 교체 확인
        if (!confirm("기존 템플릿을 JSON 파일의 내용으로 복원하시겠습니까?")) {
            return;
        }

        // 유효한 데이터만 저장
        localStorage.setItem(
            TEMPLATE_KEY,
            JSON.stringify(data)
        );

        userTemplates = data;
        selectedTemplateId = null;

        renderUserTemplates();

        showStatus(
            `템플릿 ${data.length}개를 복원했습니다.`,
            "success"
        );

    } catch (error) {

        if (error instanceof SyntaxError) {
            showStatus(
                "JSON 파일의 문법이 올바르지 않습니다.",
                "error"
            );
        } else {
            showStatus(
                "JSON 파일을 가져오지 못했습니다.",
                "error"
            );
        }

    } finally {

        jsonFileInput.value = "";

    }

});

/* =========================================
   IMAGE TRANSFORM
========================================= */

const imageScaleInput = document.getElementById("imageScale");
const imageXInput = document.getElementById("imageX");
const imageYInput = document.getElementById("imageY");

function updateImageTransform() {

    state.imageScale = Number(imageScaleInput.value);
    state.imageX = Number(imageXInput.value);
    state.imageY = Number(imageYInput.value);

    document.getElementById("imageScaleValue").textContent =
        state.imageScale + "%";

    document.getElementById("imageXValue").textContent =
        state.imageX + "%";

    document.getElementById("imageYValue").textContent =
        state.imageY + "%";

    syncNumberInputs();

    renderCanvas();
}

// 슬라이더 이벤트 연결
imageScaleInput.addEventListener("input", updateImageTransform);
imageXInput.addEventListener("input", updateImageTransform);
imageYInput.addEventListener("input", updateImageTransform);

// 이미지 설정 초기화
document.getElementById("resetImage").addEventListener("click", () => {

    imageScaleInput.value = 100;
    imageXInput.value = 50;
    imageYInput.value = 50;

    updateImageTransform();
});

/* =========================================
   NUMBER INPUT SYNC
========================================= */

const numberControlIds = [
    "imageScale",
    "imageX",
    "imageY",
    "fontSize",
    "textX",
    "textY"
];

numberControlIds.forEach(id => {

    const slider = document.getElementById(id);
    const number = document.getElementById(id + "Number");

    // 슬라이더 → 숫자 입력창
    slider.addEventListener("input", () => {
        number.value = slider.value;
    });

    // 숫자 입력창 → 슬라이더
    number.addEventListener("change", () => {

        const min = Number(slider.min);
        const max = Number(slider.max);

        let value = number.valueAsNumber;

        // 빈 값 또는 잘못된 입력 처리
        if (!Number.isFinite(value)) {
            value = Number(slider.value);
        }

        // 최소·최대 범위 제한
        value = Math.max(min, Math.min(max, value));

        slider.value = value;
        number.value = slider.value;

        // 기존 편집 기능 실행
        slider.dispatchEvent(
            new Event("input", { bubbles: true })
        );

    });

});

// 숫자 입력창 동기화
function syncNumberInputs() {

    numberControlIds.forEach(id => {

        const slider = document.getElementById(id);
        const number = document.getElementById(id + "Number");

        number.value = slider.value;

    });

}

/* =========================================
   NEW PROJECT
========================================= */

document.getElementById("newProject").addEventListener("click", () => {

    // 초기화 확인
    const confirmed = confirm(
        "현재 작업 내용이 초기화됩니다.\n새 작업을 시작하시겠습니까?"
    );

    if (!confirmed) return;

    // 이미지 초기화
    state.image = null;
    document.getElementById("imageUpload").value = "";

    // 이미지 크기 및 위치 초기화
    imageScaleInput.value = 100;
    imageXInput.value = 50;
    imageYInput.value = 50;

    // 텍스트 초기화
    textInput.value = "";
    fontSize.value = 48;
    textColor.value = "#ffffff";
    textX.value = 50;
    textY.value = 50;

    // 배경 색상 초기화
    backgroundColor.value = "#162b46";

    // 화면 비율 초기화
    state.ratio = "1:1";

    // 화면 비율 버튼 갱신
    document.querySelectorAll(".ratio-buttons button").forEach(btn => {
        btn.classList.toggle(
            "active",
            btn.textContent.trim() === "1:1"
        );
    });

    // 편집 화면 갱신
    updateImageTransform();
    updateEditor();
    syncNumberInputs();

    // 완료 메시지
    showStatus("새 작업이 시작되었습니다.", "success");

});