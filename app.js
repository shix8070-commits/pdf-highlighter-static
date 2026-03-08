// PDF.js 配置
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let currentFile = null;
let pdfDoc = null;
let currentPage = 1;
let totalPages = 0;
let highlights = [];
let scale = 1.0;
let isDrawing = false;
let drawStart = null;
let drawRect = null;
let currentColor = '#ffeb3b';
let currentBrushSize = 10;
let pendingHighlight = null; // 用于存储待添加标签的划线

// 从 localStorage 加载划线
function loadHighlightsFromStorage() {
    const saved = localStorage.getItem('pdfHighlightsV2');
    if (saved) {
        try {
            highlights = JSON.parse(saved);
            updateHighlightsList();
        } catch (e) {
            highlights = [];
        }
    }
}

// 保存划线到 localStorage
function saveHighlightsToStorage() {
    localStorage.setItem('pdfHighlightsV2', JSON.stringify(highlights));
}

// DOM 元素
const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const exportBtn = document.getElementById('exportBtn');
const clearBtn = document.getElementById('clearBtn');
const prevPageBtn = document.getElementById('prevPage');
const nextPageBtn = document.getElementById('nextPage');
const zoomInBtn = document.getElementById('zoomIn');
const zoomOutBtn = document.getElementById('zoomOut');
const pageNumSpan = document.getElementById('pageNum');
const pageCountSpan = document.getElementById('pageCount');
const zoomLevelSpan = document.getElementById('zoomLevel');
const pdfCanvas = document.getElementById('pdfCanvas');
const placeholder = document.getElementById('placeholder');
const pdfWrapper = document.getElementById('pdfWrapper');
const pdfContainer = document.getElementById('pdfContainer');
const sidebar = document.getElementById('sidebar');
const highlightsList = document.getElementById('highlightsList');
const highlightCount = document.getElementById('highlightCount');
const highlightsLayer = document.getElementById('highlightsLayer');
const colorBtns = document.querySelectorAll('.color-btn');
const brushSizeInput = document.getElementById('brushSize');
const filterTagSelect = document.getElementById('filterTag');
const tagModal = document.getElementById('tagModal');
const confirmTagBtn = document.getElementById('confirmTag');
const cancelTagBtn = document.getElementById('cancelTag');
const customTagInput = document.getElementById('customTag');
const tagBtns = document.querySelectorAll('.tag-btn');

// 初始化
uploadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', handleFileSelect);
loadHighlightsFromStorage();

// 颜色选择
colorBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        colorBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentColor = btn.dataset.color;
    });
});

// 笔刷大小
brushSizeInput.addEventListener('input', (e) => {
    currentBrushSize = parseInt(e.target.value);
});

// 翻页
prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
        renderPage(currentPage - 1);
    }
});

nextPageBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
        renderPage(currentPage + 1);
    }
});

// 缩放
zoomInBtn.addEventListener('click', () => {
    if (scale < 2.0) {
        scale += 0.2;
        renderPage(currentPage);
    }
});

zoomOutBtn.addEventListener('click', () => {
    if (scale > 0.5) {
        scale -= 0.2;
        renderPage(currentPage);
    }
});

// 筛选标签
filterTagSelect.addEventListener('change', updateHighlightsList);

// 标签弹窗
confirmTagBtn.addEventListener('click', () => {
    if (pendingHighlight) {
        const selectedTag = document.querySelector('.tag-btn.selected')?.dataset.tag || '其他';
        const customTag = customTagInput.value.trim();
        pendingHighlight.tag = customTag || selectedTag;
        highlights.push(pendingHighlight);
        saveHighlightsToStorage();
        updateHighlightsList();
        updateButtons();
        renderHighlights();
        pendingHighlight = null;
    }
    tagModal.style.display = 'none';
});

cancelTagBtn.addEventListener('click', () => {
    tagModal.style.display = 'none';
    pendingHighlight = null;
});

tagBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tagBtns.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        customTagInput.value = '';
    });
});

// 导出
exportBtn.addEventListener('click', exportHighlights);
clearBtn.addEventListener('click', clearHighlights);

// 拖拽上传
pdfContainer.addEventListener('dragover', (e) => {
    e.preventDefault();
    pdfContainer.classList.add('drag-over');
});

pdfContainer.addEventListener('dragleave', () => {
    pdfContainer.classList.remove('drag-over');
});

pdfContainer.addEventListener('drop', (e) => {
    e.preventDefault();
    pdfContainer.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type === 'application/pdf') {
        loadPDFFile(file);
    }
});

// 键盘翻页
document.addEventListener('keydown', (e) => {
    if (!pdfDoc) return;
    if (e.key === 'ArrowLeft' && currentPage > 1) {
        renderPage(currentPage - 1);
    } else if (e.key === 'ArrowRight' && currentPage < totalPages) {
        renderPage(currentPage + 1);
    }
});

// 处理文件选择
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
        loadPDFFile(file);
    }
}

// 加载 PDF 文件
async function loadPDFFile(file) {
    currentFile = file;
    
    try {
        const arrayBuffer = await file.arrayBuffer();
        pdfDoc = await pdfjsLib.getDocument(arrayBuffer).promise;
        totalPages = pdfDoc.numPages;
        
        placeholder.style.display = 'none';
        pdfWrapper.style.display = 'block';
        sidebar.style.display = 'block';
        document.getElementById('pdfTools').style.display = 'flex';
        document.getElementById('drawTools').style.display = 'flex';
        
        // 计算合适的缩放比例
        const containerWidth = pdfContainer.clientWidth - 40;
        scale = Math.min(containerWidth / 800, 1.0); // 默认适应宽度
        
        renderPage(1);
        updateButtons();
        
        // 清空之前的划线
        highlights = [];
        saveHighlightsToStorage();
        updateHighlightsList();
        highlightsLayer.innerHTML = '';
        
    } catch (error) {
        alert('PDF 加载失败：' + error.message);
    }
}

// 渲染页面
async function renderPage(pageNum) {
    if (!pdfDoc) return;
    
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: scale });
    
    pdfCanvas.height = viewport.height;
    pdfCanvas.width = viewport.width;
    
    const ctx = pdfCanvas.getContext('2d');
    await page.render({
        canvasContext: ctx,
        viewport: viewport
    }).promise;
    
    currentPage = pageNum;
    pageNumSpan.textContent = currentPage;
    pageCountSpan.textContent = totalPages;
    
    // 更新按钮状态
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
    zoomInBtn.disabled = scale >= 2.0;
    zoomOutBtn.disabled = scale <= 0.5;
    zoomLevelSpan.textContent = Math.round(scale * 100) + '%';
    
    // 重新渲染划线
    renderHighlights();
    
    // 设置鼠标事件
    setupCanvasEvents();
}

// 设置 Canvas 事件
function setupCanvasEvents() {
    pdfCanvas.removeEventListener('mousedown', startDraw);
    pdfCanvas.removeEventListener('mousemove', updateDraw);
    pdfCanvas.removeEventListener('mouseup', endDraw);
    
    pdfCanvas.addEventListener('mousedown', startDraw);
    pdfCanvas.addEventListener('mousemove', updateDraw);
    pdfCanvas.addEventListener('mouseup', endDraw);
}

// 开始绘制
function startDraw(e) {
    if (!pdfDoc) return;
    
    isDrawing = true;
    const rect = pdfCanvas.getBoundingClientRect();
    drawStart = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
    };
    
    // 创建绘制框
    drawRect = document.createElement('div');
    drawRect.style.position = 'absolute';
    drawRect.style.background = currentColor + '40'; // 40 = 25% opacity in hex
    drawRect.style.border = `${currentBrushSize}px solid ${currentColor}`;
    drawRect.style.pointerEvents = 'none';
    drawRect.style.zIndex = '1000';
    pdfWrapper.appendChild(drawRect);
}

// 更新绘制
function updateDraw(e) {
    if (!isDrawing || !drawStart) return;
    
    const rect = pdfCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const left = Math.min(drawStart.x, x);
    const top = Math.min(drawStart.y, y);
    const width = Math.abs(x - drawStart.x);
    const height = Math.abs(y - drawStart.y);
    
    drawRect.style.left = left + 'px';
    drawRect.style.top = top + 'px';
    drawRect.style.width = width + 'px';
    drawRect.style.height = height + 'px';
}

// 结束绘制
async function endDraw(e) {
    if (!isDrawing || !drawStart) return;
    
    isDrawing = false;
    
    const rect = pdfCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const left = Math.min(drawStart.x, x);
    const top = Math.min(drawStart.y, y);
    const width = Math.abs(x - drawStart.x);
    const height = Math.abs(y - drawStart.y);
    
    // 移除绘制框
    if (drawRect) {
        drawRect.remove();
        drawRect = null;
    }
    
    // 检查绘制区域是否有效
    if (width < 10 || height < 10) {
        drawStart = null;
        return;
    }
    
    // 获取该区域的文本（尝试提取）
    let text = '';
    try {
        const page = await pdfDoc.getPage(currentPage);
        const textContent = await page.getTextContent();
        
        const viewport = page.getViewport({ scale: scale });
        const textItems = textContent.items;
        
        textItems.forEach(item => {
            const itemLeft = item.transform[4];
            const itemTop = viewport.height - item.transform[5];
            const itemWidth = item.width;
            const itemHeight = item.height;
            
            // 检查文本项是否在绘制区域内
            if (itemLeft >= left && itemLeft + itemWidth <= left + width &&
                itemTop >= top && itemTop + itemHeight <= top + height) {
                text += item.str + ' ';
            }
        });
    } catch (err) {
        console.log('无法提取文本');
    }
    
    // 准备待添加的划线
    pendingHighlight = {
        id: Date.now(),
        text: text.trim() || '[图片/自定义区域]',
        page: currentPage,
        x: left,
        y: top,
        width: width,
        height: height,
        color: currentColor,
        brushSize: currentBrushSize,
        tag: '',
        timestamp: new Date().toISOString()
    };
    
    // 打开标签弹窗
    tagModal.style.display = 'flex';
    customTagInput.value = '';
    tagBtns.forEach(b => b.classList.remove('selected'));
    tagBtns[0].classList.add('selected'); // 默认选中"重点"
}

// 渲染所有划线
function renderHighlights() {
    highlightsLayer.innerHTML = '';
    
    const filtered = filterTagSelect.value === 'all' 
        ? highlights 
        : highlights.filter(h => h.tag === filterTagSelect.value);
    
    filtered.forEach(h => {
        if (h.page !== currentPage) return;
        
        const rect = document.createElement('div');
        rect.className = 'highlight-rect';
        rect.style.left = h.x + 'px';
        rect.style.top = h.y + 'px';
        rect.style.width = h.width + 'px';
        rect.style.height = h.height + 'px';
        rect.style.background = h.color + '66'; // 40% opacity
        rect.style.border = `${h.brushSize}px solid ${h.color}`;
        
        highlightsLayer.appendChild(rect);
    });
}

// 更新划线列表
function updateHighlightsList() {
    const filtered = filterTagSelect.value === 'all' 
        ? highlights 
        : highlights.filter(h => h.tag === filterTagSelect.value);
    
    highlightCount.textContent = filtered.length;
    
    if (filtered.length === 0) {
        highlightsList.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">暂无划线</p>';
        return;
    }
    
    highlightsList.innerHTML = filtered.map(h => `
        <div class="highlight-item" data-id="${h.id}" style="border-left-color: ${h.color}">
            <div class="highlight-text">${escapeHtml(h.text)}</div>
            <div class="highlight-meta">
                <span>第 ${h.page} 页</span>
                ${h.tag ? `<span class="highlight-tag">${h.tag}</span>` : ''}
                <button class="delete-highlight" onclick="deleteHighlight(${h.id})">×</button>
            </div>
        </div>
    `).join('');
}

// 删除划线
function deleteHighlight(id) {
    highlights = highlights.filter(h => h.id !== id);
    saveHighlightsToStorage();
    updateHighlightsList();
    renderHighlights();
    updateButtons();
}

// 导出划线
function exportHighlights() {
    if (highlights.length === 0) {
        alert('没有划线可导出');
        return;
    }
    
    const dataStr = JSON.stringify(highlights, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentFile.name.replace('.pdf', '')}_highlights_v2.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// 清空划线
function clearHighlights() {
    if (confirm('确定要清空所有划线吗？')) {
        highlights = [];
        saveHighlightsToStorage();
        updateHighlightsList();
        renderHighlights();
        updateButtons();
    }
}

// 更新按钮状态
function updateButtons() {
    const hasHighlights = highlights.length > 0;
    exportBtn.disabled = !currentFile || !hasHighlights;
    clearBtn.disabled = !currentFile || !hasHighlights;
}

// HTML 转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 窗口大小改变时重新渲染
window.addEventListener('resize', () => {
    if (pdfDoc) {
        renderPage(currentPage);
    }
});
