const API = 'http://localhost:3000/api';
let isAdmin = false;
let scanner = null;
let qrCanvas = null;

// ========== NAVIGATION ==========
function showHome() {
    document.querySelectorAll('.section').forEach(s => s.style.display = 'none');
    document.getElementById('homeScreen').style.display = 'block';
}

function showSection(section) {
    if (section === 'admin' && !isAdmin) {
        showAdminLogin();
        return;
    }
    
    document.getElementById('homeScreen').style.display = 'none';
    document.querySelectorAll('.section').forEach(s => s.style.display = 'none');
    
    switch(section) {
        case 'admin':
            document.getElementById('adminSection').style.display = 'block';
            loadAllStudents();
            break;
        case 'students':
            document.getElementById('studentsSection').style.display = 'block';
            loadAllStudentsForDisplay();
            break;
        case 'logs':
            document.getElementById('logsSection').style.display = 'block';
            loadLogs();
            loadStudentsForFilter();
            break;
        case 'reports':
            document.getElementById('reportsSection').style.display = 'block';
            break;
        case 'scanner':
            document.getElementById('scannerSection').style.display = 'block';
            break;
        case 'generator':
            document.getElementById('generatorSection').style.display = 'block';
            loadUsersForQR();
            break;
    }
}

// ========== INIT ==========
document.addEventListener('DOMContentLoaded', () => {
    showHome();
    loadStats();
    loadUsersForQR();
    
    // Auto refresh stats
    setInterval(loadStats, 10000);
});

// ========== STATS ==========
async function loadStats() {
    try {
        const usersRes = await fetch(`${API}/users`);
        const users = await usersRes.json();
        document.getElementById('totalStudents').textContent = users.length;
        
        const activeRes = await fetch(`${API}/active`);
        const active = await activeRes.json();
        document.getElementById('insideCount').textContent = active.length;
        
        const today = new Date().toISOString().split('T')[0];
        const logsRes = await fetch(`${API}/logs?startDate=${today}&endDate=${today}`);
        const logs = await logsRes.json();
        document.getElementById('todayEntries').textContent = logs.length;
    } catch (error) {
        console.error('Stats error:', error);
    }
}

// ========== ADMIN FUNCTIONS ==========
function showAdminLogin() {
    document.getElementById('adminModal').style.display = 'block';
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

async function adminLogin() {
    const pass = document.getElementById('adminPass').value;
    
    try {
        const res = await fetch(`${API}/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: pass })
        });
        
        const data = await res.json();
        
        if (data.success) {
            isAdmin = true;
            closeModal('adminModal');
            showSection('admin');
            showStatus('✅ Admin login successful!', true);
        } else {
            showStatus('❌ Invalid password!', false);
        }
    } catch (error) {
        showStatus('❌ Login failed!', false);
    }
}

async function loadAllStudents() {
    try {
        const res = await fetch(`${API}/users`);
        const users = await res.json();
        
        const tbody = document.getElementById('studentBody');
        tbody.innerHTML = '';
        
        users.forEach(u => {
            tbody.innerHTML += `
                <tr>
                    <td>${u.id}</td>
                    <td>${u.name}</td>
                    <td>${u.accessLevel}</td>
                    <td>
                        <span style="color: ${u.authorized ? '#00ff00' : '#ff0000'}">
                            ${u.authorized ? 'Active' : 'Inactive'}
                        </span>
                    </td>
                    <td>
                        <button class="edit-btn action-btn" onclick="editStudent('${u.id}')">Edit</button>
                        <button class="toggle-btn action-btn" onclick="toggleStatus('${u.id}', ${u.authorized})">
                            ${u.authorized ? 'Deactivate' : 'Activate'}
                        </button>
                        <button class="delete-btn action-btn" onclick="deleteStudent('${u.id}')">Delete</button>
                    </td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Load students error:', error);
    }
}

async function loadAllStudentsForDisplay() {
    try {
        const res = await fetch(`${API}/users`);
        const users = await res.json();
        
        const tbody = document.getElementById('allStudentsBody');
        tbody.innerHTML = '';
        
        users.forEach(u => {
            const date = new Date(u.createdAt).toLocaleDateString();
            tbody.innerHTML += `
                <tr>
                    <td>${u.id}</td>
                    <td>${u.name}</td>
                    <td>${u.accessLevel}</td>
                    <td>
                        <span style="color: ${u.authorized ? '#00ff00' : '#ff0000'}">
                            ${u.authorized ? 'Active' : 'Inactive'}
                        </span>
                    </td>
                    <td>${date}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Load students error:', error);
    }
}

async function loadStudentsForFilter() {
    try {
        const res = await fetch(`${API}/users`);
        const users = await res.json();
        
        const select = document.getElementById('filterStudent');
        select.innerHTML = '<option value="">All Students</option>';
        users.forEach(u => {
            select.innerHTML += `<option value="${u.id}">${u.id} - ${u.name}</option>`;
        });
    } catch (error) {
        console.error('Load filter error:', error);
    }
}

async function addStudent() {
    const id = document.getElementById('newId').value.trim();
    const name = document.getElementById('newName').value.trim();
    const access = document.getElementById('newAccess').value;
    
    if (!id || !name) {
        showStatus('❌ Fill all fields!', false);
        return;
    }
    
    if (id.length !== 4 || isNaN(id)) {
        showStatus('❌ ID must be 4 digits!', false);
        return;
    }
    
    try {
        const res = await fetch(`${API}/admin/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, name, accessLevel: access })
        });
        
        const data = await res.json();
        
        if (data.success) {
            showStatus('✅ Student added!', true);
            document.getElementById('newId').value = '';
            document.getElementById('newName').value = '';
            loadAllStudents();
            loadStats();
        } else {
            showStatus('❌ ' + data.message, false);
        }
    } catch (error) {
        showStatus('❌ Add failed!', false);
    }
}

async function editStudent(id) {
    const newName = prompt('Enter new name:');
    if (!newName) return;
    
    const newAccess = prompt('Enter access (Full/Restricted):');
    if (!newAccess || !['Full', 'Restricted'].includes(newAccess)) return;
    
    try {
        const res = await fetch(`${API}/admin/users/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName, accessLevel: newAccess })
        });
        
        const data = await res.json();
        
        if (data.success) {
            showStatus('✅ Updated!', true);
            loadAllStudents();
        }
    } catch (error) {
        showStatus('❌ Update failed!', false);
    }
}

async function toggleStatus(id, current) {
    try {
        const res = await fetch(`${API}/admin/users/${id}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ authorized: current ? 0 : 1 })
        });
        
        const data = await res.json();
        
        if (data.success) {
            showStatus(`✅ ${current ? 'Deactivated' : 'Activated'}!`, true);
            loadAllStudents();
        }
    } catch (error) {
        showStatus('❌ Status change failed!', false);
    }
}

async function deleteStudent(id) {
    if (!confirm('Delete this student?')) return;
    
    try {
        const res = await fetch(`${API}/admin/users/${id}`, {
            method: 'DELETE'
        });
        
        const data = await res.json();
        
        if (data.success) {
            showStatus('✅ Deleted!', true);
            loadAllStudents();
            loadStats();
        }
    } catch (error) {
        showStatus('❌ Delete failed!', false);
    }
}

// ========== LOGS ==========
async function loadLogs() {
    const startDate = document.getElementById('startDate')?.value || '';
    const endDate = document.getElementById('endDate')?.value || '';
    const userId = document.getElementById('filterStudent')?.value || '';
    
    let url = `${API}/logs`;
    const params = [];
    if (startDate && endDate) params.push(`startDate=${startDate}&endDate=${endDate}`);
    if (userId) params.push(`userId=${userId}`);
    if (params.length) url += '?' + params.join('&');
    
    try {
        const res = await fetch(url);
        const logs = await res.json();
        
        const tbody = document.getElementById('logsBody');
        tbody.innerHTML = '';
        
        logs.forEach(log => {
            const date = new Date(log.timestamp);
            const dateStr = date.toLocaleDateString();
            const timeStr = date.toLocaleTimeString();
            
            tbody.innerHTML += `
                <tr class="${log.action === 'Entry' ? 'log-entry' : 'log-exit'}">
                    <td>${log.userId}</td>
                    <td>${log.name}</td>
                    <td>${log.action}</td>
                    <td>${dateStr}</td>
                    <td>${timeStr}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Load logs error:', error);
    }
}

function filterLogs() {
    loadLogs();
}

// ========== EXCEL DOWNLOAD ==========
function downloadExcel(data, filename) {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Logs');
    XLSX.writeFile(wb, filename + '.xlsx');
}

async function downloadAllLogs() {
    try {
        const res = await fetch(`${API}/logs`);
        const logs = await res.json();
        
        const formatted = logs.map(log => ({
            'Register No': log.userId,
            'Name': log.name,
            'Action': log.action,
            'Date': new Date(log.timestamp).toLocaleDateString(),
            'Time': new Date(log.timestamp).toLocaleTimeString()
        }));
        
        downloadExcel(formatted, `all_logs_${new Date().toISOString().split('T')[0]}`);
        showStatus('✅ Excel downloaded!', true);
    } catch (error) {
        showStatus('❌ Download failed!', false);
    }
}

async function downloadDailyReport() {
    const today = new Date().toISOString().split('T')[0];
    
    try {
        const res = await fetch(`${API}/logs?startDate=${today}&endDate=${today}`);
        const logs = await res.json();
        
        const formatted = logs.map(log => ({
            'Register No': log.userId,
            'Name': log.name,
            'Action': log.action,
            'Time': new Date(log.timestamp).toLocaleTimeString()
        }));
        
        downloadExcel(formatted, `daily_report_${today}`);
        showStatus('✅ Daily report downloaded!', true);
    } catch (error) {
        showStatus('❌ Download failed!', false);
    }
}

async function downloadWeeklyReport() {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 7);
    
    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];
    
    try {
        const res = await fetch(`${API}/logs?startDate=${startStr}&endDate=${endStr}`);
        const logs = await res.json();
        
        const formatted = logs.map(log => ({
            'Register No': log.userId,
            'Name': log.name,
            'Action': log.action,
            'Date': new Date(log.timestamp).toLocaleDateString(),
            'Time': new Date(log.timestamp).toLocaleTimeString()
        }));
        
        downloadExcel(formatted, `weekly_report_${startStr}_to_${endStr}`);
        showStatus('✅ Weekly report downloaded!', true);
    } catch (error) {
        showStatus('❌ Download failed!', false);
    }
}

async function downloadMonthlyReport() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];
    
    try {
        const res = await fetch(`${API}/logs?startDate=${startStr}&endDate=${endStr}`);
        const logs = await res.json();
        
        const formatted = logs.map(log => ({
            'Register No': log.userId,
            'Name': log.name,
            'Action': log.action,
            'Date': new Date(log.timestamp).toLocaleDateString(),
            'Time': new Date(log.timestamp).toLocaleTimeString()
        }));
        
        downloadExcel(formatted, `monthly_report_${startStr}_to_${endStr}`);
        showStatus('✅ Monthly report downloaded!', true);
    } catch (error) {
        showStatus('❌ Download failed!', false);
    }
}

// ========== QR FUNCTIONS ==========
async function loadUsersForQR() {
    try {
        const res = await fetch(`${API}/users`);
        const users = await res.json();
        
        const select = document.getElementById('qrUserSelect');
        if (select) {
            select.innerHTML = '<option value="">Select Student</option>';
            users.forEach(u => {
                select.innerHTML += `<option value="${u.id}">${u.id} - ${u.name}</option>`;
            });
        }
    } catch (error) {
        console.error('Load users error:', error);
    }
}

function generateQR() {
    const select = document.getElementById('qrUserSelect').value;
    const manual = document.getElementById('qrManualId').value.trim();
    const id = select || manual;
    
    if (!id) {
        showStatus('❌ Select or enter ID!', false);
        return;
    }
    
    const qrDiv = document.getElementById('qrCode');
    qrDiv.innerHTML = '';
    
    new QRCode(qrDiv, {
        text: id,
        width: 200,
        height: 200
    });
    
    setTimeout(() => {
        qrCanvas = qrDiv.querySelector('canvas');
        document.getElementById('downloadQRBtn').disabled = false;
    }, 100);
    
    showStatus(`✅ QR generated for ${id}`, true);
}

function downloadQR() {
    if (qrCanvas) {
        const link = document.createElement('a');
        link.download = 'qr-code.png';
        link.href = qrCanvas.toDataURL();
        link.click();
    }
}

// ========== SCANNER ==========
function toggleScanner() {
    const reader = document.getElementById('qr-reader');
    const btn = document.getElementById('scanBtn');
    
    if (!scanner) {
        reader.style.display = 'block';
        btn.textContent = 'Stop Scanner';
        startScanner();
    } else {
        stopScanner();
        reader.style.display = 'none';
        btn.textContent = 'Start Camera Scanner';
    }
}

function startScanner() {
    scanner = new Html5Qrcode("qr-reader");
    
    scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (text) => {
            logEvent(text);
            stopScanner();
            document.getElementById('qr-reader').style.display = 'none';
            document.getElementById('scanBtn').textContent = 'Start Camera Scanner';
        }
    ).catch(() => {
        showStatus('❌ Camera error!', false);
    });
}

function stopScanner() {
    if (scanner) {
        scanner.stop().then(() => {
            scanner = null;
        });
    }
}

// ========== LOG ENTRY/EXIT ==========
async function manualLog() {
    const id = document.getElementById('scanInput').value.trim();
    if (!id) return;
    
    await logEvent(id);
    document.getElementById('scanInput').value = '';
}

async function logEvent(id) {
    try {
        const res = await fetch(`${API}/log`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
        });
        
        const data = await res.json();
        
        showStatus(data.message, data.success);
        
        if (data.success) {
            loadStats();
            if (document.getElementById('logsSection').style.display === 'block') {
                loadLogs();
            }
        }
    } catch (error) {
        showStatus('❌ Server error!', false);
    }
}

// ========== STATUS ==========
function showStatus(message, isSuccess) {
    const status = document.getElementById('status');
    status.textContent = message;
    status.className = isSuccess ? 'status success' : 'status error';
    status.style.display = 'block';
    
    setTimeout(() => {
        status.style.display = 'none';
    }, 3000);
}

// Enter key
document.addEventListener('keypress', (e) => {
    if (e.target.id === 'scanInput' && e.key === 'Enter') {
        manualLog();
    }
});