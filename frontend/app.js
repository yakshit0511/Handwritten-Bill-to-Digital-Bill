// Elements
const screens = {
    upload: document.getElementById('screen-upload'),
    edit: document.getElementById('screen-edit'),
    preview: document.getElementById('screen-preview'),
    save: document.getElementById('screen-save')
};

const navBtnNewScan = document.getElementById('btn-new-scan');
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const btnBrowse = document.getElementById('btn-browse');
const previewContainer = document.getElementById('preview-container');
const imageThumbnail = document.getElementById('image-thumbnail');
const fileNameDisplay = document.getElementById('file-name');
const btnRemoveFile = document.getElementById('btn-remove-file');
const btnScan = document.getElementById('btn-scan');
const loadingOverlay = document.getElementById('loading-overlay');
const editImagePreview = document.getElementById('edit-image-preview');

// API URLs
const API_URL = 'http://localhost:3000/api';

// State
let currentFile = null;
let parsedBillData = null;

// --- Navigation ---
function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenName].classList.add('active');
    
    if (screenName === 'upload') {
        navBtnNewScan.classList.add('hidden');
    } else {
        navBtnNewScan.classList.remove('hidden');
    }
}

navBtnNewScan.addEventListener('click', () => {
    // Reset state
    currentFile = null;
    parsedBillData = null;
    fileInput.value = '';
    previewContainer.classList.add('hidden');
    dropZone.querySelector('.upload-content').classList.remove('hidden');
    btnScan.disabled = true;
    document.getElementById('cloudinary-success').classList.add('hidden');
    showScreen('upload');
});

// --- File Upload UI ---
btnBrowse.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
        handleFileSelect(e.dataTransfer.files[0]);
    }
});

fileInput.addEventListener('change', () => {
    if (fileInput.files.length) {
        handleFileSelect(fileInput.files[0]);
    }
});

function handleFileSelect(file) {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
        alert('Please upload a valid image or PDF file.');
        return;
    }
    
    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
        alert('File size exceeds 10MB limit.');
        return;
    }

    currentFile = file;
    
    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
        imageThumbnail.src = e.target.result;
        editImagePreview.src = e.target.result;
        fileNameDisplay.textContent = file.name;
        
        dropZone.querySelector('.upload-content').classList.add('hidden');
        previewContainer.classList.remove('hidden');
        btnScan.disabled = false;
    };
    reader.readAsDataURL(file);
}

btnRemoveFile.addEventListener('click', (e) => {
    e.stopPropagation();
    currentFile = null;
    fileInput.value = '';
    previewContainer.classList.add('hidden');
    dropZone.querySelector('.upload-content').classList.remove('hidden');
    btnScan.disabled = true;
});


// --- Scanning & Parsing ---
btnScan.addEventListener('click', async () => {
    if (!currentFile) return;

    btnScan.disabled = true;
    loadingOverlay.classList.remove('hidden');
    
    try {
        // Step 1: OCR
        document.getElementById('loading-message').textContent = 'Extracting text...';
        const formData = new FormData();
        formData.append('image', currentFile);
        
        const ocrRes = await fetch(`${API_URL}/ocr`, {
            method: 'POST',
            body: formData
        });
        
        if (!ocrRes.ok) throw new Error('OCR Failed');
        const { text } = await ocrRes.json();
        
        // Step 2: Parse
        document.getElementById('loading-message').textContent = 'Parsing bill data...';
        const parseRes = await fetch(`${API_URL}/parse`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        });
        
        if (!parseRes.ok) throw new Error('Parsing Failed');
        parsedBillData = await parseRes.json();
        
        populateEditForm(parsedBillData);
        showScreen('edit');
        
    } catch (error) {
        console.error(error);
        alert('An error occurred during scanning. Please try again.');
    } finally {
        loadingOverlay.classList.add('hidden');
        btnScan.disabled = false;
    }
});

document.getElementById('btn-regenerate').addEventListener('click', () => {
    btnScan.click(); // Re-run the scan process
});

// --- Edit Form ---
function populateEditForm(data) {
    document.getElementById('field-bill-no').value = data.bill_number || '';
    document.getElementById('field-date').value = data.date || '';
    document.getElementById('field-seller-name').value = data.seller_name || '';
    document.getElementById('field-seller-address').value = data.seller_address || '';
    document.getElementById('field-customer-name').value = data.customer_name || '';
    document.getElementById('field-customer-address').value = data.customer_address || '';
    document.getElementById('field-currency').value = data.currency || 'INR';
    document.getElementById('field-notes').value = data.notes || '';
    
    document.getElementById('field-tax').value = data.tax || 0;
    document.getElementById('field-discount').value = data.discount || 0;

    const tbody = document.getElementById('items-body');
    tbody.innerHTML = '';
    
    if (data.items && data.items.length > 0) {
        data.items.forEach(item => addTableRow(item));
    } else {
        addTableRow(); // add empty row
    }
    
    calculateTotals();
}

function addTableRow(item = { name: '', quantity: 1, unit: '', unit_price: 0, total: 0 }) {
    const tbody = document.getElementById('items-body');
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td><input type="text" class="item-name" value="${item.name || ''}"></td>
        <td><input type="number" class="item-qty" value="${item.quantity || 1}" min="1" step="any"></td>
        <td><input type="text" class="item-unit" value="${item.unit || ''}"></td>
        <td><input type="number" class="item-price" value="${item.unit_price || 0}" step="any"></td>
        <td><input type="number" class="item-total" value="${item.total || 0}" readonly></td>
        <td><button type="button" class="btn-delete-row">✖</button></td>
    `;
    
    // Attach event listeners for auto-calc
    const inputs = tr.querySelectorAll('input:not(.item-total)');
    inputs.forEach(input => input.addEventListener('input', () => {
        const qty = parseFloat(tr.querySelector('.item-qty').value) || 0;
        const price = parseFloat(tr.querySelector('.item-price').value) || 0;
        tr.querySelector('.item-total').value = (qty * price).toFixed(2);
        calculateTotals();
    }));

    tr.querySelector('.btn-delete-row').addEventListener('click', () => {
        tr.remove();
        calculateTotals();
    });

    tbody.appendChild(tr);
}

document.getElementById('btn-add-row').addEventListener('click', () => addTableRow());

// Calculation Logic
['field-tax', 'field-discount'].forEach(id => {
    document.getElementById(id).addEventListener('input', calculateTotals);
});

function calculateTotals() {
    let subtotal = 0;
    document.querySelectorAll('.item-total').forEach(input => {
        subtotal += parseFloat(input.value) || 0;
    });
    
    document.getElementById('field-subtotal').value = subtotal.toFixed(2);
    
    const taxPct = parseFloat(document.getElementById('field-tax').value) || 0;
    const discount = parseFloat(document.getElementById('field-discount').value) || 0;
    
    const taxAmount = subtotal * (taxPct / 100);
    const grandTotal = subtotal + taxAmount - discount;
    
    document.getElementById('field-grand-total').value = grandTotal.toFixed(2);
}

// --- Preview Generation ---
document.getElementById('btn-generate-bill').addEventListener('click', () => {
    const currencySym = getCurrencySymbol(document.getElementById('field-currency').value);
    
    // Populate Render Fields
    document.getElementById('render-seller-name').textContent = document.getElementById('field-seller-name').value || '-';
    document.getElementById('render-seller-address').textContent = document.getElementById('field-seller-address').value || '-';
    document.getElementById('render-bill-no').textContent = document.getElementById('field-bill-no').value || '-';
    document.getElementById('render-date').textContent = document.getElementById('field-date').value || '-';
    document.getElementById('render-customer-name').textContent = document.getElementById('field-customer-name').value || '-';
    document.getElementById('render-customer-address').textContent = document.getElementById('field-customer-address').value || '-';
    document.getElementById('render-notes').textContent = document.getElementById('field-notes').value || '-';
    
    // Render Items
    const tbody = document.getElementById('render-items-body');
    tbody.innerHTML = '';
    document.querySelectorAll('#items-body tr').forEach(tr => {
        const name = tr.querySelector('.item-name').value;
        const qty = tr.querySelector('.item-qty').value;
        const unit = tr.querySelector('.item-unit').value;
        const price = tr.querySelector('.item-price').value;
        const total = tr.querySelector('.item-total').value;
        
        if (name) {
            tbody.innerHTML += `
                <tr>
                    <td>${name}</td>
                    <td>${qty}</td>
                    <td>${unit}</td>
                    <td>${currencySym}${price}</td>
                    <td>${currencySym}${total}</td>
                </tr>
            `;
        }
    });

    // Render Totals
    document.getElementById('render-subtotal').textContent = currencySym + document.getElementById('field-subtotal').value;
    document.getElementById('render-tax-pct').textContent = document.getElementById('field-tax').value;
    
    const subtotal = parseFloat(document.getElementById('field-subtotal').value) || 0;
    const taxPct = parseFloat(document.getElementById('field-tax').value) || 0;
    document.getElementById('render-tax-val').textContent = currencySym + (subtotal * (taxPct / 100)).toFixed(2);
    
    document.getElementById('render-discount').textContent = currencySym + document.getElementById('field-discount').value;
    document.getElementById('render-grand-total').textContent = currencySym + document.getElementById('field-grand-total').value;

    showScreen('preview');
});

function getCurrencySymbol(currencyCode) {
    const symbols = { 'INR': '₹', 'USD': '$', 'EUR': '€', 'GBP': '£' };
    return symbols[currencyCode] || currencyCode + ' ';
}

document.getElementById('btn-back-to-edit').addEventListener('click', () => showScreen('edit'));
document.getElementById('btn-continue-save').addEventListener('click', () => showScreen('save'));


// --- Save & Download (PDF and Cloudinary) ---
document.getElementById('btn-download-pdf').addEventListener('click', async () => {
    const btn = document.getElementById('btn-download-pdf');
    btn.disabled = true;
    btn.innerHTML = '<span class="icon">⌛</span> Generating...';

    const element = document.getElementById('bill-render-area');
    
    try {
        const canvas = await html2canvas(element, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');
        
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        pdf.save(`Bill_${document.getElementById('field-bill-no').value || 'Export'}.pdf`);
    } catch (err) {
        console.error(err);
        alert('Failed to generate PDF');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span class="icon">📄</span> Download as PDF';
    }
});


document.getElementById('btn-save-cloudinary').addEventListener('click', () => {
    // Show credentials prompt for unsigned upload
    document.getElementById('cloudinary-credentials-prompt').classList.remove('hidden');
    document.getElementById('cloudinary-success').classList.add('hidden');
});

document.getElementById('btn-confirm-cloudinary').addEventListener('click', async () => {
    const cloudName = document.getElementById('input-cloud-name').value;
    const uploadPreset = document.getElementById('input-upload-preset').value;
    
    if (!cloudName || !uploadPreset) {
        alert('Please provide both Cloud Name and Upload Preset');
        return;
    }

    const btn = document.getElementById('btn-confirm-cloudinary');
    btn.disabled = true;
    btn.textContent = 'Uploading...';

    try {
        // Upload original image via direct Cloudinary REST API (Unsigned)
        const url = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
        
        const formData = new FormData();
        formData.append('file', currentFile);
        formData.append('upload_preset', uploadPreset);
        formData.append('folder', `billscan-ai/${new Date().toISOString().split('T')[0]}`);
        formData.append('tags', `bill, digitized, ${document.getElementById('field-currency').value}, ${document.getElementById('field-seller-name').value}`);

        const res = await fetch(url, {
            method: 'POST',
            body: formData
        });

        if (!res.ok) throw new Error('Cloudinary Upload Failed');
        const data = await res.json();

        document.getElementById('cloudinary-credentials-prompt').classList.add('hidden');
        document.getElementById('cloudinary-success').classList.remove('hidden');
        document.getElementById('cloudinary-url').value = data.secure_url;
        
    } catch (err) {
        console.error(err);
        alert('Failed to upload to Cloudinary');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Confirm & Upload';
    }
});

document.getElementById('btn-copy-url').addEventListener('click', () => {
    const input = document.getElementById('cloudinary-url');
    input.select();
    document.execCommand('copy');
    const btn = document.getElementById('btn-copy-url');
    btn.textContent = 'Copied!';
    setTimeout(() => btn.textContent = 'Copy', 2000);
});
