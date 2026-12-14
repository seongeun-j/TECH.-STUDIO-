/* ========================================
   TECH. STUDIO v2.0
   01. COMMON SETTINGS
======================================== */

"use strict";

const $ = id => document.getElementById(id);

const canvas = $("previewCanvas");
const ctx = canvas.getContext("2d");

const THEME_KEY = "techStudioTheme";
const TEMPLATE_KEY = "techStudioTemplates";

const MAX_TEXTS = 5;
const MAX_ROWS = 8;
const MAX_COLS = 4;

const ratioSizes = {
    "1:1": { width: 1080, height: 1080 },
    "4:5": { width: 1080, height: 1350 },
    "9:16": { width: 1080, height: 1920 }
};

const fonts = {
    "sans-serif": '"Malgun Gothic", Arial, sans-serif',
    "Malgun Gothic": '"Malgun Gothic", sans-serif',
    "serif": '"Batang", Georgia, serif',
    "Arial": 'Arial, sans-serif',
    "Consolas": 'Consolas, "Courier New", monospace'
};

function createId() {
    return globalThis.crypto?.randomUUID?.()
        ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function showStatus(message, type = "") {
    $("statusMessage").textContent = message;
    $("statusMessage").className = type;
}


/* ========================================
   02. THEME
======================================== */

function applyTheme(theme) {

    document.body.dataset.theme = theme;

    $("themeToggle").textContent =
        theme === "dark" ? "☀" : "☾";

    $("themeToggle").title =
        theme === "dark"
            ? "라이트 모드로 변경"
            : "다크 모드로 변경";

    $("themeToggle").setAttribute(
        "aria-label",
        $("themeToggle").title
    );
}

try {
    applyTheme(
        localStorage.getItem(THEME_KEY) === "dark"
            ? "dark"
            : "light"
    );
} catch {
    applyTheme("light");
}

$("themeToggle").addEventListener("click", () => {

    const nextTheme =
        document.body.dataset.theme === "dark"
            ? "light"
            : "dark";

    applyTheme(nextTheme);

    try {
        localStorage.setItem(THEME_KEY, nextTheme);
    } catch {
        showStatus("테마 설정을 저장하지 못했습니다.", "error");
    }
});


/* ========================================
   03. EDITOR STATE
======================================== */

function createText(options = {}) {

    return {
        id: createId(),
        type: "text",

        text: "새 텍스트",

        fontFamily: "sans-serif",
        fontSize: 48,
        fontWeight: "bold",
        textColor: "#ffffff",
        align: "center",

        x: 50,
        y: 50,

        ...options
    };
}

function createTable() {

    return {
        id: createId(),
        type: "table",

        rows: 3,
        cols: 2,

        cells: [
            ["구분", "설명"],
            ["항목 1", "내용 입력"],
            ["항목 2", "내용 입력"]
        ],

        fontSize: 28,
        textColor: "#ffffff",
        headerColor: "#2563eb",
        bodyColor: "#1e293b",
        borderColor: "#94a3b8",

        scale: 85,

        x: 50,
        y: 60
    };
}

const firstText = createText({
    text: "What is Zero Trust?"
});

const state = {

    ratio: "1:1",
    backgroundColor: "#15283f",

    layers: [firstText],
    selectedLayerId: firstText.id,

    image: null,
    imageScale: 100,
    imageX: 50,
    imageY: 50
};

let userTemplates = [];
let imageRequestId = 0;

function getSelectedLayer() {

    return state.layers.find(
        layer => layer.id === state.selectedLayerId
    ) || null;
}

function getSelectedText() {

    const layer = getSelectedLayer();

    return layer?.type === "text"
        ? layer
        : null;
}

function getSelectedTable() {

    const layer = getSelectedLayer();

    return layer?.type === "table"
        ? layer
        : null;
}


/* ========================================
   04. TEXT WRAPPING
======================================== */

function wrapText(text, maxWidth) {

    const lines = [];

    const paragraphs = String(text).split(/\r?\n/);

    const segmenter = typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter("ko", {
            granularity: "grapheme"
        })
        : null;

    paragraphs.forEach(paragraph => {

        let line = "";

        // 빈 줄 유지
        if (paragraph === "") {
            lines.push("");
            return;
        }

        // 공백을 기준으로 단어 분리
        const words = paragraph.match(/\s+|\S+/g) || [];

        words.forEach(word => {

            const nextLine = line + word;

            // 현재 줄에 단어를 추가할 수 있는 경우
            if (ctx.measureText(nextLine).width <= maxWidth) {
                line = nextLine;
                return;
            }

            // 공백이 최대 너비를 초과하는 경우
            if (/^\s+$/.test(word)) {
                if (line.trimEnd()) {
                    lines.push(line.trimEnd());
                }
                line = "";
                return;
            }

            // 기존 줄 저장
            if (line.trimEnd()) {
                lines.push(line.trimEnd());
                line = "";
            }

            // 단어 전체가 한 줄에 들어가는 경우
            if (ctx.measureText(word).width <= maxWidth) {
                line = word;
                return;
            }

            // 한 줄보다 긴 단어는 글자 단위로 분리
            const characters = segmenter
                ? Array.from(
                    segmenter.segment(word),
                    item => item.segment
                )
                : Array.from(word);

            characters.forEach(character => {

                const nextPart = line + character;

                if (
                    ctx.measureText(nextPart).width > maxWidth
                    && line
                ) {
                    lines.push(line);
                    line = character;
                } else {
                    line = nextPart;
                }
            });
        });

        lines.push(line.trimEnd());
    });

    return lines;
}


/* ========================================
   05. TEXT RENDERING
======================================== */

function drawTextLayer(layer) {

    if (!layer.text) return;

    ctx.save();

    const font = fonts[layer.fontFamily]
        || fonts["sans-serif"];

    ctx.font =
        `${layer.fontWeight} ${layer.fontSize}px ${font}`;

    ctx.fillStyle = layer.textColor;
    ctx.textAlign = layer.align;
    ctx.textBaseline = "middle";

    // 캔버스 내부 여백
    const padding = canvas.width * 0.05;

    const maxWidth = canvas.width - padding * 2;

    const lines = wrapText(
        layer.text,
        maxWidth
    );

    const lineHeight = layer.fontSize * 1.3;

    // 실제 텍스트 너비와 높이 계산
    const textWidth = Math.max(
        ...lines.map(line => ctx.measureText(line).width)
    );

    const textHeight = lines.length * lineHeight;

    // 이동 가능한 영역 계산
    const availableWidth = Math.max(
        0,
        canvas.width - padding * 2 - textWidth
    );

    const availableHeight = Math.max(
        0,
        canvas.height - padding * 2 - textHeight
    );

    // 텍스트가 캔버스 내부에서 이동하도록 설정
    const left =
        padding + availableWidth * layer.x / 100;

    const top =
        padding + availableHeight * layer.y / 100;

    let x;

    // 텍스트 정렬 반영
    if (layer.align === "left") {
        x = left;
    } else if (layer.align === "right") {
        x = left + textWidth;
    } else {
        x = left + textWidth / 2;
    }

    const startY = top + lineHeight / 2;

    lines.forEach((line, index) => {

        ctx.fillText(
            line,
            x,
            startY + index * lineHeight
        );
    });

    ctx.restore();
}


/* ========================================
   06. TABLE RENDERING
======================================== */

function drawTableLayer(layer) {

    ctx.save();

    const tableWidth =
        canvas.width * layer.scale / 100;

    const cellWidth =
        tableWidth / layer.cols;

    const padding = 12;

    const fontSize = layer.fontSize;
    const lineHeight = fontSize * 1.3;

    const wrappedRows = [];
    const rowHeights = [];

    // 셀 내용에 따라 필요한 행 높이 계산
    for (let row = 0; row < layer.rows; row++) {

        ctx.font =
            `${row === 0 ? "bold" : "normal"} ` +
            `${fontSize}px ${fonts["sans-serif"]}`;

        const rowLines = [];

        for (let col = 0; col < layer.cols; col++) {

            const text = layer.cells[row]?.[col] ?? "";

            rowLines.push(
                wrapText(
                    text,
                    Math.max(1, cellWidth - padding * 2)
                )
            );
        }

        const maxLines = Math.max(
            1,
            ...rowLines.map(lines => lines.length)
        );

        const rowHeight = Math.max(
            60,
            maxLines * lineHeight + padding * 2
        );

        wrappedRows.push(rowLines);
        rowHeights.push(rowHeight);
    }

    const tableHeight = rowHeights.reduce(
        (sum, height) => sum + height,
        0
    );

    const startX =
        canvas.width * layer.x / 100
        - tableWidth / 2;

    const startY =
        canvas.height * layer.y / 100
        - tableHeight / 2;

    let currentY = startY;

    for (let row = 0; row < layer.rows; row++) {

        const cellHeight = rowHeights[row];

        for (let col = 0; col < layer.cols; col++) {

            const cellX = startX + col * cellWidth;
            const cellY = currentY;

            // 셀 배경
            ctx.fillStyle = row === 0
                ? layer.headerColor
                : layer.bodyColor;

            ctx.fillRect(
                cellX,
                cellY,
                cellWidth,
                cellHeight
            );

            // 셀 테두리
            ctx.strokeStyle = layer.borderColor;
            ctx.lineWidth = 2;

            ctx.strokeRect(
                cellX,
                cellY,
                cellWidth,
                cellHeight
            );

            // 셀 텍스트
            ctx.save();

            ctx.beginPath();

            ctx.rect(
                cellX + 2,
                cellY + 2,
                cellWidth - 4,
                cellHeight - 4
            );

            ctx.clip();

            ctx.font =
                `${row === 0 ? "bold" : "normal"} ` +
                `${fontSize}px ${fonts["sans-serif"]}`;

            ctx.fillStyle = layer.textColor;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            const lines = wrappedRows[row][col];

            const textY =
                cellY + cellHeight / 2
                - ((lines.length - 1) * lineHeight) / 2;

            lines.forEach((line, index) => {

                ctx.fillText(
                    line,
                    cellX + cellWidth / 2,
                    textY + index * lineHeight
                );
            });

            ctx.restore();
        }

        currentY += cellHeight;
    }

    ctx.restore();
}


/* ========================================
   07. IMAGE RENDERING
======================================== */

function drawImageLayer() {

    if (!state.image) return;

    const image = state.image;

    const baseScale = Math.max(
        canvas.width / image.naturalWidth,
        canvas.height / image.naturalHeight
    );

    const scale =
        baseScale * state.imageScale / 100;

    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;

    const x =
        canvas.width * state.imageX / 100
        - width / 2;

    const y =
        canvas.height * state.imageY / 100
        - height / 2;

    ctx.drawImage(
        image,
        x,
        y,
        width,
        height
    );
}


/* ========================================
   08. MAIN CANVAS RENDERING
======================================== */

function renderCanvas() {

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    ctx.fillStyle = state.backgroundColor;

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    drawImageLayer();

    state.layers.forEach(layer => {

        if (layer.type === "text") {
            drawTextLayer(layer);
        }

        if (layer.type === "table") {
            drawTableLayer(layer);
        }
    });
}


/* ========================================
   09. LAYER MANAGEMENT
======================================== */

function renderLayerList() {

    const container = $("layerList");

    container.replaceChildren();

    if (state.layers.length === 0) {

        const message = document.createElement("p");

        message.className = "empty-message";
        message.textContent = "추가된 요소가 없습니다.";

        container.appendChild(message);
    }

    state.layers.forEach(layer => {

        const row = document.createElement("div");

        row.className = "layer-item";

        if (layer.id === state.selectedLayerId) {
            row.classList.add("active");
        }

        const icon = document.createElement("span");

        icon.className = "layer-icon";

        icon.textContent =
            layer.type === "text" ? "T" : "▦";

        const selectButton =
            document.createElement("button");

        selectButton.type = "button";
        selectButton.className = "layer-select";

        selectButton.textContent =
            layer.type === "text"
                ? layer.text.trim() || "빈 텍스트"
                : `표 · ${layer.rows}행 × ${layer.cols}열`;

        selectButton.title = selectButton.textContent;

        selectButton.addEventListener("click", () => {
            selectLayer(layer.id);
        });

        const deleteButton =
            document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "layer-delete";
        deleteButton.textContent = "×";
        deleteButton.title = "레이어 삭제";

        deleteButton.setAttribute(
            "aria-label",
            "레이어 삭제"
        );

        deleteButton.addEventListener("click", () => {
            deleteLayer(layer.id);
        });

        row.append(
            icon,
            selectButton,
            deleteButton
        );

        container.appendChild(row);
    });

    $("addTextBtn").disabled =
        state.layers.filter(
            layer => layer.type === "text"
        ).length >= MAX_TEXTS;

    $("addTableBtn").disabled =
        state.layers.some(
            layer => layer.type === "table"
        );
}

function selectLayer(id) {

    state.selectedLayerId = id;

    const layer = getSelectedLayer();

    if (!layer) return;

    syncEditorControls();
    renderLayerList();

    if (layer.type === "text") {

        $("textSection").open = true;
        $("tableSection").open = false;

    } else {

        $("textSection").open = false;
        $("tableSection").open = true;
    }
}

function deleteLayer(id) {

    state.layers = state.layers.filter(
        layer => layer.id !== id
    );

    if (state.selectedLayerId === id) {

        state.selectedLayerId =
            state.layers.at(-1)?.id ?? null;
    }

    refreshEditor();

    showStatus("레이어가 삭제되었습니다.", "success");
}

$("addTextBtn").addEventListener("click", () => {

    const count = state.layers.filter(
        layer => layer.type === "text"
    ).length;

    if (count >= MAX_TEXTS) {

        showStatus(
            "텍스트는 최대 5개까지 추가할 수 있습니다.",
            "error"
        );

        return;
    }

    const layer = createText({
        text: `텍스트 ${count + 1}`,
        y: Math.min(85, 25 + count * 12)
    });

    state.layers.push(layer);

    selectLayer(layer.id);
    renderCanvas();

    $("textInput").focus();

    showStatus("텍스트가 추가되었습니다.", "success");
});

$("addTableBtn").addEventListener("click", () => {

    if (state.layers.some(
        layer => layer.type === "table"
    )) return;

    const layer = createTable();

    state.layers.push(layer);

    selectLayer(layer.id);
    renderCanvas();

    showStatus("표가 추가되었습니다.", "success");
});


/* ========================================
   10. CONTROL SYNCHRONIZATION
======================================== */

function setRangeValue(id, value) {

    $(id).value = value;

    const numberInput = $(`${id}Number`);

    if (numberInput) {
        numberInput.value = value;
    }
}

function setActiveButtons(attribute, value) {

    document.querySelectorAll(
        `[data-${attribute}]`
    ).forEach(button => {

        const active =
            button.dataset[attribute] === value;

        button.classList.toggle("active", active);

        button.setAttribute(
            "aria-pressed",
            String(active)
        );
    });
}

function setSectionDisabled(sectionId, disabled) {

    $(sectionId)
        .querySelectorAll(
            "input, textarea, select, button"
        )
        .forEach(element => {
            element.disabled = disabled;
        });
}

function syncEditorControls() {

    const layer = getSelectedLayer();

    const text = getSelectedText();
    const table = getSelectedTable();

    setSectionDisabled("textSection", !text);
    setSectionDisabled("positionSection", !layer);

    $("tableControls").hidden = !table;
    $("tableHint").hidden = Boolean(table);

    if (text) {

        $("textInput").value = text.text;
        $("fontFamily").value = text.fontFamily;
        $("textColor").value = text.textColor;

        setRangeValue("fontSize", text.fontSize);

        setActiveButtons(
            "weight",
            text.fontWeight
        );

        setActiveButtons(
            "align",
            text.align
        );
    }

    if (table) {

        $("tableRows").value = table.rows;
        $("tableCols").value = table.cols;

        $("tableTextColor").value =
            table.textColor;

        $("tableHeaderColor").value =
            table.headerColor;

        $("tableBodyColor").value =
            table.bodyColor;

        $("tableBorderColor").value =
            table.borderColor;

        setRangeValue(
            "tableFontSize",
            table.fontSize
        );

        setRangeValue(
            "tableScale",
            table.scale
        );

        renderTableCellEditor();
    }

    if (layer) {

        setRangeValue("textX", layer.x);
        setRangeValue("textY", layer.y);
    }

    setRangeValue(
        "imageScale",
        state.imageScale
    );

    setRangeValue("imageX", state.imageX);
    setRangeValue("imageY", state.imageY);

    $("backgroundColor").value =
        state.backgroundColor;

    $("removeImage").disabled = !state.image;
}

function refreshEditor() {

    renderLayerList();
    syncEditorControls();
    renderCanvas();
}


/* ========================================
   11. RANGE & NUMBER INPUT
======================================== */

function bindRange(id, callback) {

    const slider = $(id);
    const numberInput = $(`${id}Number`);

    const min = Number(slider.min);
    const max = Number(slider.max);

    slider.addEventListener("input", () => {

        const value = Number(slider.value);

        numberInput.value = value;

        callback(value);
    });

    numberInput.addEventListener("input", () => {

        if (numberInput.value === "") return;

        const value = Number(numberInput.value);

        if (
            !Number.isFinite(value)
            || value < min
            || value > max
        ) return;

        slider.value = value;

        callback(Number(slider.value));
    });

    numberInput.addEventListener("change", () => {

        const raw = numberInput.value;

        const value =
            raw === "" || !Number.isFinite(Number(raw))
                ? Number(slider.value)
                : clamp(Number(raw), min, max);

        slider.value = value;
        numberInput.value = slider.value;

        callback(Number(slider.value));
    });
}


/* ========================================
   12. TEXT EDITING
======================================== */

$("textInput").addEventListener("input", event => {

    const layer = getSelectedText();

    if (!layer) return;

    layer.text = event.target.value;

    renderLayerList();
    renderCanvas();
});

$("fontFamily").addEventListener("change", event => {

    const layer = getSelectedText();

    if (!layer) return;

    layer.fontFamily = event.target.value;

    renderCanvas();
});

bindRange("fontSize", value => {

    const layer = getSelectedText();

    if (!layer) return;

    layer.fontSize = value;

    renderCanvas();
});

$("textColor").addEventListener("input", event => {

    const layer = getSelectedText();

    if (!layer) return;

    layer.textColor = event.target.value;

    renderCanvas();
});

document.querySelectorAll("[data-weight]")
    .forEach(button => {

        button.addEventListener("click", () => {

            const layer = getSelectedText();

            if (!layer) return;

            layer.fontWeight =
                button.dataset.weight;

            setActiveButtons(
                "weight",
                layer.fontWeight
            );

            renderCanvas();
        });
    });

document.querySelectorAll("[data-align]")
    .forEach(button => {

        button.addEventListener("click", () => {

            const layer = getSelectedText();

            if (!layer) return;

            layer.align = button.dataset.align;

            setActiveButtons(
                "align",
                layer.align
            );

            renderCanvas();
        });
    });


/* ========================================
   13. POSITION EDITING
======================================== */

bindRange("textX", value => {

    const layer = getSelectedLayer();

    if (!layer) return;

    layer.x = value;

    renderCanvas();
});

bindRange("textY", value => {

    const layer = getSelectedLayer();

    if (!layer) return;

    layer.y = value;

    renderCanvas();
});

$("resetPosition").addEventListener("click", () => {

    const layer = getSelectedLayer();

    if (!layer) return;

    layer.x = 50;
    layer.y = 50;

    syncEditorControls();
    renderCanvas();

    showStatus("요소 위치가 초기화되었습니다.", "success");
});


/* ========================================
   14. TABLE CELL EDITOR
======================================== */

function renderTableCellEditor() {

    const table = getSelectedTable();

    const container = $("tableCellEditor");

    container.replaceChildren();

    if (!table) return;

    for (let row = 0; row < table.rows; row++) {

        const rowElement =
            document.createElement("div");

        rowElement.className = "table-cell-row";

        rowElement.style.gridTemplateColumns =
            `repeat(${table.cols}, minmax(0, 1fr))`;

        for (let col = 0; col < table.cols; col++) {

                        const input =
                document.createElement("textarea");

            input.id = `table-cell-${row}-${col}`;
            input.name = `table-cell-${row}-${col}`;

            input.rows = 2;

            input.value =
                table.cells[row]?.[col] ?? "";

            input.placeholder =
                `${row + 1}행 ${col + 1}열`;

            input.setAttribute(
                "aria-label",
                input.placeholder
            );

            if (row === 0) {
                input.classList.add("header-cell");
            }

            input.addEventListener("input", () => {

                table.cells[row][col] = input.value;

                renderCanvas();
            });

            rowElement.appendChild(input);
        }

        container.appendChild(rowElement);
    }
}

$("resizeTable").addEventListener("click", () => {

    const table = getSelectedTable();

    if (!table) return;

    const rows = Number($("tableRows").value);
    const cols = Number($("tableCols").value);

    if (
        !Number.isInteger(rows)
        || !Number.isInteger(cols)
        || rows < 2
        || rows > MAX_ROWS
        || cols < 2
        || cols > MAX_COLS
    ) {

        showStatus(
            "표는 2~8행, 2~4열로 설정해주세요.",
            "error"
        );

        return;
    }

    if (rows < table.rows || cols < table.cols) {

        if (!confirm(
            "표 크기를 줄이면 일부 셀 내용이 삭제될 수 있습니다. 계속하시겠습니까?"
        )) {

            $("tableRows").value = table.rows;
            $("tableCols").value = table.cols;

            return;
        }
    }

    const nextCells = Array.from(
        { length: rows },
        (_, row) => Array.from(
            { length: cols },
            (_, col) => table.cells[row]?.[col] ?? ""
        )
    );

    table.rows = rows;
    table.cols = cols;
    table.cells = nextCells;

    refreshEditor();

    showStatus("표 크기가 변경되었습니다.", "success");
});

bindRange("tableFontSize", value => {

    const table = getSelectedTable();

    if (!table) return;

    table.fontSize = value;

    renderCanvas();
});

bindRange("tableScale", value => {

    const table = getSelectedTable();

    if (!table) return;

    table.scale = value;

    renderCanvas();
});

const tableColorControls = {
    tableTextColor: "textColor",
    tableHeaderColor: "headerColor",
    tableBodyColor: "bodyColor",
    tableBorderColor: "borderColor"
};

Object.entries(tableColorControls)
    .forEach(([id, property]) => {

        $(id).addEventListener("input", event => {

            const table = getSelectedTable();

            if (!table) return;

            table[property] = event.target.value;

            renderCanvas();
        });
    });


/* ========================================
   15. IMAGE UPLOAD
======================================== */

$("imageUpload").addEventListener("change", event => {

    const file = event.target.files[0];

    event.target.value = "";

    if (!file) return;

    const requestId = ++imageRequestId;

    const allowedTypes = [
        "image/png",
        "image/jpeg"
    ];

    if (!allowedTypes.includes(file.type)) {

        showStatus(
            "PNG 또는 JPEG만 사용할 수 있습니다. 기존 작업은 유지됩니다.",
            "error"
        );

        return;
    }

    if (file.size > 10 * 1024 * 1024) {

        showStatus(
            "10MB 이하의 이미지만 사용할 수 있습니다.",
            "error"
        );

        return;
    }

    const image = new Image();

    const url = URL.createObjectURL(file);

    image.onload = () => {

        URL.revokeObjectURL(url);

        if (requestId !== imageRequestId) return;

        if (
            image.naturalWidth * image.naturalHeight
            > 40000000
        ) {

            showStatus(
                "이미지 해상도가 너무 큽니다. 기존 작업은 유지됩니다.",
                "error"
            );

            return;
        }

        if (state.image && file.type === "image/png") {

            state.imageScale = 100;
            state.imageX = 50;
            state.imageY = 50;
        }

        state.image = image;

        refreshEditor();

        showStatus(
            "이미지가 추가되었습니다.",
            "success"
        );
    };

    image.onerror = () => {

        URL.revokeObjectURL(url);

        if (requestId !== imageRequestId) return;

        showStatus(
            "이미지를 읽을 수 없습니다. 기존 작업은 유지됩니다.",
            "error"
        );
    };

    image.src = url;
});

$("removeImage").addEventListener("click", () => {

    imageRequestId++;

    state.image = null;

    refreshEditor();

    showStatus("이미지가 제거되었습니다.", "success");
});

bindRange("imageScale", value => {

    state.imageScale = value;

    renderCanvas();
});

bindRange("imageX", value => {

    state.imageX = value;

    renderCanvas();
});

bindRange("imageY", value => {

    state.imageY = value;

    renderCanvas();
});

$("resetImageTransform")
    .addEventListener("click", () => {

        state.imageScale = 100;
        state.imageX = 50;
        state.imageY = 50;

        syncEditorControls();
        renderCanvas();

        showStatus(
            "이미지 설정이 초기화되었습니다.",
            "success"
        );
    });


/* ========================================
   16. BACKGROUND & RATIO
======================================== */

$("backgroundColor")
    .addEventListener("input", event => {

        state.backgroundColor =
            event.target.value;

        renderCanvas();
    });

function changeRatio(ratio) {

    const size = ratioSizes[ratio];

    if (!size) return;

    state.ratio = ratio;

    canvas.width = size.width;
    canvas.height = size.height;

    document.querySelectorAll(".ratio-btn")
        .forEach(button => {

            const active =
                button.dataset.ratio === ratio;

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });

    $("canvasSize").textContent =
        `${size.width} × ${size.height} px`;

    renderCanvas();
}

document.querySelectorAll(".ratio-btn")
    .forEach(button => {

        button.addEventListener("click", () => {

            changeRatio(button.dataset.ratio);

            showStatus(
                `화면 비율이 ${state.ratio}로 변경되었습니다.`,
                "success"
            );
        });
    });


/* ========================================
   17. IT DEFAULT TEMPLATES
======================================== */

const defaultTemplates = {

    study: {

        backgroundColor: "#1e40af",

        layers: [

            {
                text: "NETWORK SECURITY · STUDY",
                fontSize: 30,
                textColor: "#bfdbfe",
                y: 12
            },

            {
                text: "What is Zero Trust?",
                fontSize: 68,
                y: 28
            },

            {
                text:
                    "모든 접근을 지속적으로 검증하고\n" +
                    "필요한 권한만 부여하는 보안 모델",
                fontSize: 40,
                fontWeight: "normal",
                y: 48
            },

            {
                text:
                    "01. 지속적인 인증\n" +
                    "02. 최소 권한 부여\n" +
                    "03. 접근 및 행위 모니터링",
                fontSize: 36,
                fontWeight: "normal",
                y: 73
            }
        ]
    },

    command: {

        backgroundColor: "#102e28",

        layers: [

            {
                text: "LINUX · COMMAND",
                fontSize: 30,
                textColor: "#6ee7b7",
                y: 12
            },

            {
                text: "Docker 상태 확인",
                fontSize: 64,
                y: 28
            },

            {
                text:
                    "$ docker ps\n" +
                    "$ docker compose ps",
                fontFamily: "Consolas",
                fontSize: 46,
                textColor: "#6ee7b7",
                align: "left",
                x: 10,
                y: 50
            },

            {
                text:
                    "실행 중인 컨테이너와\n" +
                    "서비스의 상태를 확인합니다.",
                fontSize: 36,
                fontWeight: "normal",
                y: 76
            }
        ]
    },

    error: {

        backgroundColor: "#45252b",

        layers: [

            {
                text: "TROUBLESHOOTING",
                fontSize: 30,
                textColor: "#fca5a5",
                y: 12
            },

            {
                text: "502 Bad Gateway",
                fontSize: 64,
                y: 28
            },

            {
                text:
                    "CAUSE\n" +
                    "Backend 연결 상태 확인",
                fontSize: 40,
                textColor: "#fca5a5",
                y: 50
            },

            {
                text:
                    "SOLUTION\n" +
                    "서비스 로그 및 네트워크 점검",
                fontSize: 38,
                fontWeight: "normal",
                y: 76
            }
        ]
    },

    project: {

        backgroundColor: "#30254f",

        layers: [

            {
                text: "TECH PROJECT",
                fontSize: 30,
                textColor: "#ddd6fe",
                y: 12
            },

            {
                text: "My Infrastructure Project",
                fontSize: 60,
                y: 30
            },

            {
                text:
                    "프로젝트 목적\n" +
                    "안정적인 서비스 운영 환경 구축",
                fontSize: 40,
                y: 52
            },

            {
                text:
                    "TECH STACK\n" +
                    "Linux · Docker · Python",
                fontSize: 36,
                textColor: "#ddd6fe",
                y: 76
            }
        ]
    },

    award: {

        backgroundColor: "#403820",

        layers: [

            {
                text: "ACHIEVEMENT",
                fontSize: 32,
                textColor: "#fde68a",
                y: 15
            },

            {
                text: "☆",
                fontSize: 120,
                textColor: "#fde68a",
                y: 35
            },

            {
                text: "자격증 취득 및 성과 기록",
                fontSize: 52,
                y: 58
            },

            {
                text: "자격증명 · 취득일 입력",
                fontSize: 36,
                fontWeight: "normal",
                y: 78
            }
        ]
    },

    community: {

        backgroundColor: "#dbeafe",

        layers: [

            {
                text: "TECH COMMUNITY",
                fontSize: 30,
                textColor: "#1e40af",
                y: 12
            },

            {
                text: "함께 성장하는 IT 스터디",
                fontSize: 60,
                textColor: "#172554",
                y: 30
            },

            {
                text:
                    "학습 주제\n" +
                    "네트워크 · 인프라 · 개발",
                fontSize: 40,
                textColor: "#1e40af",
                y: 53
            },

            {
                text:
                    "일정 및 참여 방법을 입력하세요.",
                fontSize: 34,
                textColor: "#334155",
                fontWeight: "normal",
                y: 78
            }
        ]
    }
};

function applyTemplate(name) {

    const template = defaultTemplates[name];

    if (!template) return;

    if (!confirm(
        "현재 편집 내용을 기본 템플릿으로 변경하시겠습니까?"
    )) return;

    imageRequestId++;

    state.backgroundColor =
        template.backgroundColor;

    state.layers = template.layers.map(
        layer => createText(layer)
    );

    state.selectedLayerId =
        state.layers[0]?.id ?? null;

    state.image = null;
    state.imageScale = 100;
    state.imageX = 50;
    state.imageY = 50;

    changeRatio("1:1");

    refreshEditor();

    $("textSection").open = true;
    $("tableSection").open = false;

    showStatus(
        `${name.toUpperCase()} 템플릿이 적용되었습니다.`,
        "success"
    );
}

document.querySelectorAll("[data-template]")
    .forEach(button => {

        button.addEventListener("click", () => {

            applyTemplate(
                button.dataset.template
            );
        });
    });


/* ========================================
   18. NEW PROJECT
======================================== */

$("newProject").addEventListener("click", () => {

    if (!confirm(
        "현재 작업을 초기화하시겠습니까? 저장된 템플릿은 유지됩니다."
    )) return;

    imageRequestId++;

    const layer = createText({
        text: ""
    });

    state.layers = [layer];
    state.selectedLayerId = layer.id;

    state.backgroundColor = "#15283f";

    state.image = null;
    state.imageScale = 100;
    state.imageX = 50;
    state.imageY = 50;

    $("imageUpload").value = "";

    changeRatio("1:1");

    refreshEditor();

    $("textSection").open = true;
    $("tableSection").open = false;
    $("positionSection").open = false;
    $("imageSection").open = false;

    showStatus("새 작업이 시작되었습니다.", "success");
});


/* ========================================
   19. PNG DOWNLOAD
======================================== */

function downloadBlob(blob, filename) {

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

$("downloadImage").addEventListener("click", () => {

    renderCanvas();

    canvas.toBlob(blob => {

        if (!blob) {

            showStatus(
                "이미지 다운로드에 실패했습니다.",
                "error"
            );

            return;
        }

        const ratio =
            state.ratio.replace(":", "x");

        downloadBlob(
            blob,
            `TECH-STUDIO_${ratio}_${Date.now()}.png`
        );

        showStatus(
            "PNG 다운로드가 완료되었습니다.",
            "success"
        );

    }, "image/png");
});


/* ========================================
   20. TEMPLATE SNAPSHOT
======================================== */

function getImageData() {

    if (!state.image) return null;

    const imageCanvas =
        document.createElement("canvas");

    // 저장 용량을 줄이기 위한 최대 해상도
    const scale = Math.min(
        1,
        1920 / Math.max(
            state.image.naturalWidth,
            state.image.naturalHeight
        )
    );

    imageCanvas.width = Math.max(
        1,
        Math.round(
            state.image.naturalWidth * scale
        )
    );

    imageCanvas.height = Math.max(
        1,
        Math.round(
            state.image.naturalHeight * scale
        )
    );

    imageCanvas.getContext("2d").drawImage(
        state.image,
        0,
        0,
        imageCanvas.width,
        imageCanvas.height
    );

    return imageCanvas.toDataURL("image/png");
}

function createSnapshot(name, id = createId()) {

    return {

        version: 2,

        id,
        name,

        ratio: state.ratio,

        backgroundColor:
            state.backgroundColor,

        layers: clone(state.layers),

        image: getImageData(),

        imageScale: state.imageScale,
        imageX: state.imageX,
        imageY: state.imageY
    };
}

function persistTemplates(nextTemplates) {

    // 저장 성공 후에만 기존 목록 교체
    localStorage.setItem(
        TEMPLATE_KEY,
        JSON.stringify(nextTemplates)
    );

    userTemplates = nextTemplates;

    renderUserTemplates();
}


/* ========================================
   21. TEMPLATE VALIDATION
======================================== */

function isColor(value) {

    return typeof value === "string"
        && /^#[0-9a-f]{6}$/i.test(value);
}

function isNumberInRange(value, min, max) {

    return Number.isFinite(value)
        && value >= min
        && value <= max;
}

function validImageData(value) {

    return value === null
        || (
            typeof value === "string"
            && value.length <= 30000000
            && /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/
                .test(value)
        );
}

function validateLayer(layer) {

    if (
        !layer
        || typeof layer.id !== "string"
        || !layer.id.trim()
        || !isNumberInRange(layer.x, 0, 100)
        || !isNumberInRange(layer.y, 0, 100)
    ) return false;

    if (layer.type === "text") {

        return (

            typeof layer.text === "string"

            && Object.hasOwn(
                fonts,
                layer.fontFamily
            )

            && isNumberInRange(
                layer.fontSize,
                12,
                240
            )

            && ["normal", "bold"].includes(
                layer.fontWeight
            )

            && ["left", "center", "right"].includes(
                layer.align
            )

            && isColor(layer.textColor)
        );
    }

    if (layer.type === "table") {

        return (

            Number.isInteger(layer.rows)
            && Number.isInteger(layer.cols)

            && isNumberInRange(
                layer.rows, 2, MAX_ROWS
            )

            && isNumberInRange(
                layer.cols, 2, MAX_COLS
            )

            && Array.isArray(layer.cells)

            && layer.cells.length === layer.rows

            && layer.cells.every(row =>

                Array.isArray(row)

                && row.length === layer.cols

                && row.every(
                    cell => typeof cell === "string"
                )
            )

            && isNumberInRange(
                layer.fontSize, 12, 72
            )

            && isNumberInRange(
                layer.scale, 30, 100
            )

            && isColor(layer.textColor)
            && isColor(layer.headerColor)
            && isColor(layer.bodyColor)
            && isColor(layer.borderColor)
        );
    }

    return false;
}

function validateTemplate(template) {

    if (
        !template

        || template.version !== 2

        || typeof template.id !== "string"
        || !template.id.trim()

        || typeof template.name !== "string"
        || !template.name.trim()

        || !Object.hasOwn(
            ratioSizes,
            template.ratio
        )

        || !isColor(template.backgroundColor)

        || !Array.isArray(template.layers)

        || !validImageData(template.image)

        || !isNumberInRange(
            template.imageScale, 10, 200
        )

        || !isNumberInRange(
            template.imageX, 0, 100
        )

        || !isNumberInRange(
            template.imageY, 0, 100
        )
    ) return false;

    if (!template.layers.every(validateLayer)) {
        return false;
    }

    const ids = template.layers.map(
        layer => layer.id
    );

    if (new Set(ids).size !== ids.length) {
        return false;
    }

    const textCount = template.layers.filter(
        layer => layer.type === "text"
    ).length;

    const tableCount = template.layers.filter(
        layer => layer.type === "table"
    ).length;

    return textCount <= MAX_TEXTS
        && tableCount <= 1;
}


/* ========================================
   22. LEGACY TEMPLATE MIGRATION
======================================== */

function migrateTemplate(template) {

    if (!template || typeof template !== "object") {
        throw new Error("잘못된 템플릿입니다.");
    }

    if (template.version === 2) {
        return template;
    }

    if (
        template.version !== undefined
        && template.version !== 1
    ) {
        throw new Error("지원하지 않는 버전입니다.");
    }

    // 기존 v1.0 필수 항목 확인
    if (
        typeof template.id !== "string"
        || !template.id.trim()

        || typeof template.name !== "string"
        || !template.name.trim()

        || typeof template.text !== "string"

        || !isNumberInRange(
            template.fontSize, 12, 240
        )

        || !isColor(template.textColor)

        || !isNumberInRange(
            template.textX, 0, 100
        )

        || !isNumberInRange(
            template.textY, 0, 100
        )

        || !isColor(template.backgroundColor)

        || !Object.hasOwn(
            ratioSizes,
            template.ratio
        )
    ) {
        throw new Error("기존 템플릿 필수 항목 누락");
    }

    return {

        version: 2,

        id: template.id,
        name: template.name,

        ratio: template.ratio,

        backgroundColor:
            template.backgroundColor,

        layers: [

            createText({

                text: template.text,
                fontSize: template.fontSize,
                textColor: template.textColor,

                x: template.textX,
                y: template.textY,

                fontFamily: "Malgun Gothic"
            })
        ],

        image: template.image ?? null,

        imageScale:
            template.imageScale ?? 100,

        imageX:
            template.imageX ?? 50,

        imageY:
            template.imageY ?? 50
    };
}

function normalizeTemplates(data) {

    if (!Array.isArray(data)) {
        throw new Error("템플릿 배열이 필요합니다.");
    }

    const result = data.map(migrateTemplate);

    const ids = new Set();

    for (const template of result) {

        if (!validateTemplate(template)) {
            throw new Error("템플릿 필수 항목 오류");
        }

        if (ids.has(template.id)) {
            throw new Error("중복 템플릿 ID");
        }

        ids.add(template.id);
    }

    return result;
}


/* ========================================
   23. USER TEMPLATE LIST
======================================== */

function renderUserTemplates() {

    const container = $("templateList");

    container.replaceChildren();

    if (userTemplates.length === 0) {

        const message =
            document.createElement("p");

        message.className = "empty-message";

        message.textContent =
            "저장된 템플릿이 없습니다.";

        container.appendChild(message);

        return;
    }

    userTemplates.forEach(template => {

        const row = document.createElement("div");

        row.className = "user-template-row";

        const loadButton =
            document.createElement("button");

        loadButton.className =
            "user-template-item";

        loadButton.textContent = template.name;
        loadButton.title = template.name;

        loadButton.addEventListener("click", () => {

            loadUserTemplate(template.id);
        });

        const editButton =
            document.createElement("button");

        editButton.className =
            "template-edit-btn";

        editButton.textContent = "✎";
        editButton.title = "템플릿 수정";

        editButton.addEventListener("click", () => {

            updateUserTemplate(template.id);
        });

        const deleteButton =
            document.createElement("button");

        deleteButton.className =
            "template-delete-btn";

        deleteButton.textContent = "×";
        deleteButton.title = "템플릿 삭제";

        deleteButton.addEventListener("click", () => {

            deleteUserTemplate(template.id);
        });

        row.append(
            loadButton,
            editButton,
            deleteButton
        );

        container.appendChild(row);
    });
}


/* ========================================
   24. SAVE TEMPLATE
======================================== */

$("saveTemplate").addEventListener("click", () => {

    const name = prompt("템플릿 이름을 입력하세요.");

    if (name === null) return;

    if (!name.trim()) {

        showStatus(
            "템플릿 이름을 입력해주세요.",
            "error"
        );

        return;
    }

    try {

        const template =
            createSnapshot(name.trim());

        persistTemplates([
            ...userTemplates,
            template
        ]);

        showStatus(
            "템플릿이 저장되었습니다.",
            "success"
        );

    } catch {

        showStatus(
            "저장에 실패했습니다. 브라우저 저장 공간을 확인해주세요.",
            "error"
        );
    }
});


/* ========================================
   25. LOAD TEMPLATE
======================================== */

async function decodeImage(data) {

    if (!data) return null;

    const image = new Image();

    image.src = data;

    await image.decode();

    return image;
}

async function loadUserTemplate(id) {

    const template = userTemplates.find(
        item => item.id === id
    );

    if (!template) return;

    const requestId = ++imageRequestId;

    try {

        const restoredImage =
            await decodeImage(template.image);

        if (requestId !== imageRequestId) return;

        state.layers = clone(template.layers);

        state.selectedLayerId =
            state.layers[0]?.id ?? null;

        state.backgroundColor =
            template.backgroundColor;

        state.image = restoredImage;

        state.imageScale =
            template.imageScale;

        state.imageX = template.imageX;
        state.imageY = template.imageY;

        changeRatio(template.ratio);

        refreshEditor();

        const selected = getSelectedLayer();

        if (selected) {
            selectLayer(selected.id);
        }

        showStatus(
            `"${template.name}" 템플릿을 불러왔습니다.`,
            "success"
        );

    } catch {

        showStatus(
            "템플릿 복원에 실패했습니다. 기존 작업은 유지됩니다.",
            "error"
        );
    }
}


/* ========================================
   26. UPDATE & DELETE TEMPLATE
======================================== */

function updateUserTemplate(id) {

    const template = userTemplates.find(
        item => item.id === id
    );

    if (!template) return;

    if (!confirm(
        "현재 편집 내용으로 템플릿을 수정하시겠습니까?"
    )) return;

    const name = prompt(
        "템플릿 이름을 입력하세요.",
        template.name
    );

    if (name === null) return;

    if (!name.trim()) {

        showStatus(
            "템플릿 이름을 입력해주세요.",
            "error"
        );

        return;
    }

    try {

        const updated = createSnapshot(
            name.trim(),
            template.id
        );

        const next = userTemplates.map(
            item => item.id === id
                ? updated
                : item
        );

        persistTemplates(next);

        showStatus(
            "템플릿이 수정되었습니다.",
            "success"
        );

    } catch {

        showStatus(
            "템플릿 수정에 실패했습니다.",
            "error"
        );
    }
}

function deleteUserTemplate(id) {

    const template = userTemplates.find(
        item => item.id === id
    );

    if (!template) return;

    if (!confirm(
        `"${template.name}" 템플릿을 삭제하시겠습니까?`
    )) return;

    try {

        persistTemplates(
            userTemplates.filter(
                item => item.id !== id
            )
        );

        showStatus(
            "템플릿이 삭제되었습니다.",
            "success"
        );

    } catch {

        showStatus(
            "템플릿 삭제에 실패했습니다.",
            "error"
        );
    }
}


/* ========================================
   27. JSON EXPORT
======================================== */

$("exportJson").addEventListener("click", () => {

    if (userTemplates.length === 0) {

        showStatus(
            "내보낼 템플릿이 없습니다.",
            "error"
        );

        return;
    }

    const blob = new Blob(

        [
            JSON.stringify(
                userTemplates,
                null,
                2
            )
        ],

        {
            type: "application/json"
        }
    );

    downloadBlob(
        blob,
        "tech-studio-templates.json"
    );

    showStatus(
        "JSON 내보내기가 완료되었습니다.",
        "success"
    );
});


/* ========================================
   28. JSON IMPORT
======================================== */

$("importJson").addEventListener("click", () => {

    $("jsonFile").click();
});

$("jsonFile").addEventListener("change", async event => {

    const file = event.target.files[0];

    event.target.value = "";

    if (!file) return;

    if (file.size > 30 * 1024 * 1024) {

        showStatus(
            "JSON 파일 용량이 너무 큽니다.",
            "error"
        );

        return;
    }

    try {

        const raw = await file.text();

        const parsed = JSON.parse(raw);

        const imported =
            normalizeTemplates(parsed);

        // 저장 전에 이미지 데이터 검증
        for (const template of imported) {

            if (template.image) {

                await decodeImage(
                    template.image
                );
            }
        }

        // 동일 ID는 중복 저장하지 않음
        const existingIds = new Set(
            userTemplates.map(
                template => template.id
            )
        );

        const newTemplates = imported.filter(
            template => !existingIds.has(template.id)
        );

        if (newTemplates.length === 0) {

            showStatus(
                "새로 가져올 템플릿이 없습니다.",
                "success"
            );

            return;
        }

        persistTemplates([
            ...userTemplates,
            ...newTemplates
        ]);

        showStatus(
            `${newTemplates.length}개의 템플릿을 가져왔습니다.`,
            "success"
        );

    } catch {

        showStatus(
            "JSON 형식 또는 필수 항목이 올바르지 않습니다. 기존 템플릿은 유지됩니다.",
            "error"
        );
    }
});


/* ========================================
   29. INITIALIZATION
======================================== */

function initialize() {

    let storageError = false;

    try {

        const saved =
            localStorage.getItem(TEMPLATE_KEY);

        if (saved) {

            userTemplates = normalizeTemplates(
                JSON.parse(saved)
            );
        }

    } catch {

        storageError = true;

        // 기존 저장 데이터는 삭제하지 않음
        userTemplates = [];
    }

    renderUserTemplates();

    changeRatio("1:1");

    refreshEditor();

    if (storageError) {

        showStatus(
            "기존 템플릿을 읽지 못했습니다. 저장 데이터를 확인해주세요.",
            "error"
        );

    } else {

        showStatus(
            "TECH. STUDIO v2.0 편집 준비가 완료되었습니다.",
            "success"
        );
    }
}

initialize();