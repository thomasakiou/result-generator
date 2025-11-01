// Upload CSV JavaScript
document.addEventListener('DOMContentLoaded', function() {
    initializeUploadPage();
});

async function initializeUploadPage() {
    try {
        // Load schools for the dropdown
        await loadSchools();
        
        // Initialize form handlers
        const uploadForm = document.getElementById('uploadForm');
        const fileInput = document.getElementById('csvFile');
        const fileDisplay = document.querySelector('.file-input-display span');
        
        // File input change handler
        if (fileInput) {
            fileInput.addEventListener('change', function(e) {
                const fileName = e.target.files[0]?.name || 'Click to select CSV file';
                fileDisplay.textContent = fileName;
                
                if (e.target.files[0]) {
                    document.querySelector('.file-input-display').style.borderColor = '#28a745';
                    document.querySelector('.file-input-display').style.backgroundColor = '#d4edda';
                }
            });
        }
        
        // Form submission handler
        if (uploadForm) {
            uploadForm.addEventListener('submit', handleFormSubmission);
        }
        
        // Download template button
        const downloadBtn = document.getElementById('downloadTemplate');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', async function(e) {
                e.preventDefault();
                try {
                    LoadingOverlay.show('Generating template...');
                    await ApiService.downloadTemplate();
                    showNotification('Template downloaded successfully', 'success');
                } catch (error) {
                    handleApiError(error);
                } finally {
                    LoadingOverlay.hide();
                }
            });
        }
        
        // Initialize tabs
        initializeTabs();
        
    } catch (error) {
        handleApiError(error);
        showServerConnectionError();
    }
}

async function loadSchools() {
    try {
        const schools = await ApiService.getSchools();
        const schoolSelect = document.getElementById('school_id');
        
        if (schoolSelect) {
            // Clear existing options except the first one
            while (schoolSelect.children.length > 1) {
                schoolSelect.removeChild(schoolSelect.lastChild);
            }
            
            if (schools.length > 0) {
                schools.forEach(school => {
                    const option = document.createElement('option');
                    option.value = school.id;
                    option.textContent = school.name;
                    schoolSelect.appendChild(option);
                });
            } else {
                // If no schools exist, create a default one
                try {
                    const newSchool = await ApiService.createSchool({
                        name: 'Default High School',
                        address: '123 Education Street, City',
                        email: 'info@defaultschool.edu',
                        phone: '+1234567890'
                    });
                    
                    const option = document.createElement('option');
                    option.value = newSchool.id;
                    option.textContent = newSchool.name;
                    schoolSelect.appendChild(option);
                    
                    showNotification('Created default school. You can add more schools later.', 'info');
                } catch (createError) {
                    console.error('Error creating default school:', createError);
                    showNotification('No schools available. Please contact administrator.', 'warning');
                }
            }
        }
    } catch (error) {
        console.error('Error loading schools:', error);
        showNotification('Failed to load schools. Please check your connection.', 'error');
    }
}

async function handleFormSubmission(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData();
    
    // Get file from the file input
    const fileInput = document.getElementById('csvFile');
    const file = fileInput.files[0];
    
    if (!file || file.size === 0) {
        showNotification('Please select a CSV file', 'error');
        return;
    }
    
    // Validate file type
    if (!file.name.toLowerCase().endsWith('.csv')) {
        showNotification('Please select a valid CSV file', 'error');
        return;
    }
    
    // Validate file size
    if (file.size > CONFIG.MAX_FILE_SIZE) {
        showNotification('File size too large. Maximum size is 16MB.', 'error');
        return;
    }
    
    // Get school_id
    const schoolId = document.getElementById('school_id').value;
    if (!schoolId) {
        showNotification('Please select a school', 'error');
        return;
    }
    
    // Prepare FormData for API
    formData.append('file', file);
    formData.append('school_id', schoolId);
    
    // Show progress
    showProgress();
    
    try {
        const result = await ApiService.uploadCSV(formData);
        hideProgress();
        showResult(result);
    } catch (error) {
        hideProgress();
        console.error('Upload error:', error);
        showResult({
            success: false,
            message: handleApiError(error, false)
        });
    }
}

function showProgress() {
    const progressDiv = document.getElementById('uploadProgress');
    const resultDiv = document.getElementById('uploadResult');
    
    if (progressDiv) {
        progressDiv.style.display = 'block';
    }
    if (resultDiv) {
        resultDiv.style.display = 'none';
    }
    
    // Animate progress bar
    const progressFill = document.querySelector('.progress-fill');
    if (progressFill) {
        progressFill.style.animation = 'progress-animation 2s ease-in-out infinite';
    }
}

function hideProgress() {
    const progressDiv = document.getElementById('uploadProgress');
    if (progressDiv) {
        progressDiv.style.display = 'none';
    }
}

function showResult(data) {
    const resultDiv = document.getElementById('uploadResult');
    const contentDiv = document.querySelector('.result-content');
    
    if (!resultDiv || !contentDiv) return;
    
    // Set result styling based on success/failure
    resultDiv.className = `result-card ${data.success ? 'success' : 'error'}`;
    
    let html = '';
    
    if (data.success) {
        html = `
            <div class="success-result">
                <i class="fas fa-check-circle" style="color: #28a745; font-size: 2em; margin-bottom: 15px;"></i>
                <h3>Upload Successful!</h3>
                <p>${data.message}</p>
                ${data.students_count ? `<p><strong>${data.students_count}</strong> students processed successfully.</p>` : ''}
                ${data.students && data.students.length > 0 ? `
                    <div class="preview-students">
                        <h4>Sample processed students:</h4>
                        <ul>
                            ${data.students.slice(0, 5).map(student => `
                                <li>${student.name} (${student.student_number})</li>
                            `).join('')}
                        </ul>
                        ${data.students.length > 5 ? `<p>...and ${data.students.length - 5} more students</p>` : ''}
                    </div>
                ` : ''}
                <div class="result-actions">
                    <a href="index.html" class="btn-result">
                        <i class="fas fa-home"></i> Go to Dashboard
                    </a>
                    <button onclick="resetForm()" class="btn-result secondary">
                        <i class="fas fa-plus"></i> Upload Another File
                    </button>
                </div>
            </div>
        `;
    } else {
        html = `
            <div class="error-result">
                <i class="fas fa-exclamation-triangle" style="color: #dc3545; font-size: 2em; margin-bottom: 15px;"></i>
                <h3>Upload Failed</h3>
                <p>${data.message}</p>
                <div class="error-help">
                    <h4>Common issues:</h4>
                    <ul>
                        <li>Missing required columns in CSV file</li>
                        <li>Invalid data format in some cells</li>
                        <li>Empty subject names or scores</li>
                        <li>Duplicate student numbers</li>
                    </ul>
                </div>
                <div class="result-actions">
                    <button onclick="document.getElementById('downloadTemplate').click()" class="btn-result">
                        <i class="fas fa-download"></i> Download Template
                    </button>
                    <button onclick="resetForm()" class="btn-result secondary">
                        <i class="fas fa-retry"></i> Try Again
                    </button>
                </div>
            </div>
        `;
    }
    
    contentDiv.innerHTML = html;
    resultDiv.style.display = 'block';
    
    // Scroll to result
    resultDiv.scrollIntoView({ behavior: 'smooth' });
}

function resetForm() {
    const form = document.getElementById('uploadForm');
    const resultDiv = document.getElementById('uploadResult');
    const fileDisplay = document.querySelector('.file-input-display span');
    const fileInputDisplay = document.querySelector('.file-input-display');
    
    if (form) {
        form.reset();
    }
    
    if (resultDiv) {
        resultDiv.style.display = 'none';
    }
    
    if (fileDisplay) {
        fileDisplay.textContent = 'Click to select CSV file';
    }
    
    if (fileInputDisplay) {
        fileInputDisplay.style.borderColor = '#4a90e2';
        fileInputDisplay.style.backgroundColor = '#f8f9fa';
    }
}

function initializeTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const buttonText = this.textContent.toLowerCase();
            let targetTab = 'required';
            
            if (buttonText.includes('subject')) {
                targetTab = 'subjects';
            } else if (buttonText.includes('example')) {
                targetTab = 'example';
            }
            
            // Remove active class from all buttons and contents
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));
            
            // Add active class to clicked button
            this.classList.add('active');
            
            // Show corresponding content
            const targetContent = document.getElementById(targetTab);
            if (targetContent) {
                targetContent.classList.add('active');
            }
        });
    });
}

function showTab(tabName) {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    // Remove active class from all
    tabButtons.forEach(btn => btn.classList.remove('active'));
    tabContents.forEach(content => content.classList.remove('active'));
    
    // Add active class to target
    const targetBtn = Array.from(tabButtons).find(btn => 
        btn.textContent.toLowerCase().includes(tabName)
    );
    if (targetBtn) {
        targetBtn.classList.add('active');
    }
    
    const targetContent = document.getElementById(tabName);
    if (targetContent) {
        targetContent.classList.add('active');
    }
}

function showServerConnectionError() {
    const container = document.querySelector('.upload-section');
    if (container) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 100px 20px;">
                <i class="fas fa-exclamation-triangle fa-4x" style="color: #dc3545; margin-bottom: 30px;"></i>
                <h2>Server Connection Error</h2>
                <p>Cannot connect to the backend server. Please ensure:</p>
                <ul style="text-align: left; display: inline-block; margin: 20px 0;">
                    <li>The backend server is running on port 8000</li>
                    <li>PostgreSQL database is configured and accessible</li>
                    <li>CORS is properly configured for this domain</li>
                </ul>
                <button onclick="location.reload()" class="action-btn primary">
                    <i class="fas fa-refresh"></i> Retry Connection
                </button>
            </div>
        `;
    }
}

// Additional CSS for upload page specific styles
const additionalCSS = `
    .preview-students {
        background: #f8f9fa;
        padding: 15px;
        border-radius: 8px;
        margin: 15px 0;
        text-align: left;
    }
    
    .preview-students ul {
        margin: 10px 0;
        padding-left: 20px;
    }
    
    .preview-students li {
        margin: 5px 0;
    }
    
    .error-help {
        background: #fff3cd;
        padding: 15px;
        border-radius: 8px;
        margin: 15px 0;
        text-align: left;
        border-left: 4px solid #ffc107;
    }
    
    .error-help h4 {
        color: #856404;
        margin-bottom: 10px;
    }
    
    .error-help ul {
        margin: 0;
        padding-left: 20px;
    }
    
    .error-help li {
        margin: 5px 0;
        color: #856404;
    }
`;

const style = document.createElement('style');
style.textContent = additionalCSS;
document.head.appendChild(style);