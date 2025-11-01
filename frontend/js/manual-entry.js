// Manual Entry JavaScript
let currentStep = 1;
const totalSteps = 3;

// Fallback notification function if not loaded from api.js
if (typeof showNotification === 'undefined') {
    function showNotification(message, type = 'info') {
        console.log(`${type.toUpperCase()}: ${message}`);
        alert(`${type.toUpperCase()}: ${message}`);
    }
}

document.addEventListener('DOMContentLoaded', function() {
    initializeManualEntry();
});

async function initializeManualEntry() {
    try {
        // Load schools for the dropdown
        await loadSchools();
        
        // Initialize form handlers
        const form = document.getElementById('manualEntryForm');
        if (form) {
            console.log('Adding submit event listener to form');
            form.addEventListener('submit', handleFormSubmission);
        } else {
            console.error('Form with id "manualEntryForm" not found!');
        }
        
        // Add first subject by default
        addSubject();
        
        // Initialize form validation
        initializeValidation();
        
    } catch (error) {
        console.error('Error initializing manual entry:', error);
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
        showNotification('Could not load schools. Please refresh the page.', 'warning');
    }
}

function nextStep() {
    console.log('Next step called, current step:', currentStep);
    const isValid = validateCurrentStep();
    console.log('Current step validation result:', isValid);
    
    if (isValid) {
        if (currentStep < totalSteps) {
            hideStep(currentStep);
            currentStep++;
            showStep(currentStep);
            updateStepProgress();
            
            // Populate review section if moving to step 3
            if (currentStep === 3) {
                populateReview();
            }
        }
    } else {
        console.log('Validation failed, staying on current step');
    }
}

function previousStep() {
    if (currentStep > 1) {
        hideStep(currentStep);
        currentStep--;
        showStep(currentStep);
        updateStepProgress();
    }
}

function showStep(step) {
    const stepElement = document.getElementById(`formStep${step}`);
    if (stepElement) {
        stepElement.classList.add('active');
    }
}

function hideStep(step) {
    const stepElement = document.getElementById(`formStep${step}`);
    if (stepElement) {
        stepElement.classList.remove('active');
    }
}

function updateStepProgress() {
    // Update step indicators
    for (let i = 1; i <= totalSteps; i++) {
        const stepIndicator = document.getElementById(`step${i}`);
        if (stepIndicator) {
            if (i < currentStep) {
                stepIndicator.classList.add('completed');
                stepIndicator.classList.remove('active');
            } else if (i === currentStep) {
                stepIndicator.classList.add('active');
                stepIndicator.classList.remove('completed');
            } else {
                stepIndicator.classList.remove('active', 'completed');
            }
        }
    }
}

function validateCurrentStep() {
    switch (currentStep) {
        case 1:
            return validateStudentInfo();
        case 2:
            return validateSubjects();
        case 3:
            return true; // Review step doesn't need validation
        default:
            return false;
    }
}

function validateStudentInfo() {
    const schoolId = document.getElementById('school_id').value;
    const studentNumber = document.getElementById('student_number').value.trim();
    const studentName = document.getElementById('student_name').value.trim();
    
    if (!schoolId) {
        showNotification('Please select a school', 'error');
        return false;
    }
    
    if (!studentNumber) {
        showNotification('Please enter a student number', 'error');
        return false;
    }
    
    if (!studentName) {
        showNotification('Please enter a student name', 'error');
        return false;
    }
    
    return true;
}

function validateSubjects() {
    // Get subject entries that are not in the template (exclude the hidden template)
    const container = document.getElementById('subjectsContainer');
    const subjectEntries = container ? container.querySelectorAll('.subject-entry') : [];
    console.log('Validating subjects - found entries:', subjectEntries.length);
    
    // Debug: Check if container exists and what's in it
    debugSubjects();
    
    if (subjectEntries.length === 0) {
        console.log('No subject entries found - trying to add one');
        addSubject();
        // Re-check after adding
        const newSubjectEntries = container ? container.querySelectorAll('.subject-entry') : [];
        if (newSubjectEntries.length === 0) {
            showNotification('Unable to add subjects. Please refresh the page and try again.', 'error');
            return false;
        }
        return validateSubjects(); // Re-validate with the new subject
    }
    
    let validSubjects = 0;
    const subjects = new Set();
    let firstError = null;
    
    subjectEntries.forEach((entry, index) => {
        const nameInput = entry.querySelector('input[name="subject_name[]"]');
        const ca1Input = entry.querySelector('input[name="ca1[]"]');
        const ca2Input = entry.querySelector('input[name="ca2[]"]');
        const examInput = entry.querySelector('input[name="exam[]"]');
        const totalInput = entry.querySelector('input[name="total[]"]');
        
        const subjectName = nameInput ? nameInput.value.trim() : '';
        const ca1 = ca1Input ? parseFloat(ca1Input.value) : 0;
        const ca2 = ca2Input ? parseFloat(ca2Input.value) : 0;
        const exam = examInput ? parseFloat(examInput.value) : 0;
        const total = totalInput ? parseFloat(totalInput.value) : (ca1 + ca2 + exam);
        
        console.log(`Subject ${index + 1}: name="${subjectName}", ca1=${ca1}, ca2=${ca2}, exam=${exam}, total=${total}`);
        
        // Skip completely empty entries
        if (!subjectName && ca1 === 0 && ca2 === 0 && exam === 0) {
            console.log(`Skipping empty subject ${index + 1}`);
            return;
        }
        
        if (!subjectName) {
            if (!firstError) firstError = `Please enter name for subject ${index + 1}`;
            return;
        }
        
        if (subjects.has(subjectName.toLowerCase())) {
            if (!firstError) firstError = `Duplicate subject: ${subjectName}`;
            return;
        }
        
        // Validate individual score components
        if (isNaN(ca1) || ca1 < 0 || ca1 > 30) {
            if (!firstError) firstError = `CA1 must be between 0-30 for ${subjectName}`;
            return;
        }
        
        if (isNaN(ca2) || ca2 < 0 || ca2 > 30) {
            if (!firstError) firstError = `CA2 must be between 0-30 for ${subjectName}`;
            return;
        }
        
        if (isNaN(exam) || exam < 0 || exam > 40) {
            if (!firstError) firstError = `Exam must be between 0-40 for ${subjectName}`;
            return;
        }
        
        // This subject is valid
        subjects.add(subjectName.toLowerCase());
        validSubjects++;
    });
    
    console.log('Valid subjects found:', validSubjects);
    
    if (validSubjects === 0) {
        showNotification(firstError || 'Please add at least one complete subject with name and score', 'error');
        return false;
    }
    
    if (firstError) {
        showNotification(firstError, 'error');
        return false;
    }
    
    console.log('Subject validation passed with', validSubjects, 'subjects');
    return true;
}

function addSubject() {
    const container = document.getElementById('subjectsContainer');
    const template = document.querySelector('.add-subject-template');
    
    console.log('Adding subject - container:', container, 'template:', template);
    
    if (container && template) {
        const newSubject = template.cloneNode(true);
        newSubject.classList.remove('add-subject-template');
        newSubject.style.display = 'block';
        
        console.log('Created new subject element:', newSubject);
        
        // Add animation
        newSubject.style.opacity = '0';
        newSubject.style.transform = 'translateY(20px)';
        
        container.appendChild(newSubject);
        
        // Animate in
        setTimeout(() => {
            newSubject.style.transition = 'all 0.3s ease';
            newSubject.style.opacity = '1';
            newSubject.style.transform = 'translateY(0)';
        }, 10);
        
        // Focus on the subject name input
        const nameInput = newSubject.querySelector('input[name="subject_name[]"]');
        if (nameInput) {
            nameInput.focus();
        }
        
        // Add auto-calculation for CA1, CA2, Exam -> Total -> Grade
        const ca1Input = newSubject.querySelector('input[name="ca1[]"]');
        const ca2Input = newSubject.querySelector('input[name="ca2[]"]');
        const examInput = newSubject.querySelector('input[name="exam[]"]');
        const totalInput = newSubject.querySelector('input[name="total[]"]');
        const gradeInput = newSubject.querySelector('input[name="grade[]"]');
        
        function calculateSubjectTotal() {
            const ca1 = parseFloat(ca1Input.value) || 0;
            const ca2 = parseFloat(ca2Input.value) || 0;
            const exam = parseFloat(examInput.value) || 0;
            
            const total = ca1 + ca2 + exam;
            totalInput.value = total;
            gradeInput.value = calculateGrade(total);
        }
        
        if (ca1Input) ca1Input.addEventListener('input', calculateSubjectTotal);
        if (ca2Input) ca2Input.addEventListener('input', calculateSubjectTotal);
        if (examInput) examInput.addEventListener('input', calculateSubjectTotal);
    }
}

function removeSubject(button) {
    const subjectEntry = button.closest('.subject-entry');
    const container = document.getElementById('subjectsContainer');
    
    // Check if there are multiple subjects before removing
    const remainingSubjects = container.querySelectorAll('.subject-entry');
    if (remainingSubjects.length <= 1) {
        showNotification('At least one subject is required', 'warning');
        return;
    }
    
    if (subjectEntry) {
        // Animate out
        subjectEntry.style.transition = 'all 0.3s ease';
        subjectEntry.style.opacity = '0';
        subjectEntry.style.transform = 'translateX(100px)';
        
        setTimeout(() => {
            subjectEntry.remove();
        }, 300);
    }
}

function calculateGrade(score) {
    if (score >= 90) return 'A+';
    if (score >= 85) return 'A';
    if (score >= 80) return 'A-';
    if (score >= 75) return 'B+';
    if (score >= 70) return 'B';
    if (score >= 65) return 'B-';
    if (score >= 60) return 'C+';
    if (score >= 55) return 'C';
    if (score >= 50) return 'C-';
    if (score >= 45) return 'D+';
    if (score >= 40) return 'D';
    return 'F';
}

function getAttendanceDisplay() {
    const daysPresent = document.getElementById('days_present').value;
    const daysOpen = document.getElementById('days_open').value;
    
    if (daysPresent && daysOpen) {
        return `${daysPresent}/${daysOpen}`;
    } else if (daysPresent) {
        return `${daysPresent}/Not specified`;
    } else if (daysOpen) {
        return `Not specified/${daysOpen}`;
    }
    return 'Not specified';
}

function populateReview() {
    // Populate student information
    const studentInfoDiv = document.getElementById('reviewStudentInfo');
    const schoolSelect = document.getElementById('school_id');
    
    const studentInfo = [
        { label: 'School', value: schoolSelect.options[schoolSelect.selectedIndex].text },
        { label: 'Student Number', value: document.getElementById('student_number').value },
        { label: 'Student Name', value: document.getElementById('student_name').value },
        { label: 'Class', value: document.getElementById('class_name').value || 'Not specified' },
        { label: 'Term', value: document.getElementById('term').value || 'Not specified' },
        { label: 'Sex', value: document.getElementById('sex').value || 'Not specified' },
        { label: 'Session', value: document.getElementById('year_session').value || 'Not specified' },
        { label: 'Class Teacher', value: document.getElementById('teacher_name').value || 'Not specified' },
        { label: 'Teacher Comment', value: document.getElementById('teacher_comment').value || 'Not specified' },
        { label: 'Number in Class', value: document.getElementById('number_in_class').value || 'Not specified' },
        { label: 'Days Opened', value: document.getElementById('days_open').value || 'Not specified' },
        { label: 'Days Present', value: document.getElementById('days_present').value || 'Not specified' },
        { label: 'Attendance', value: getAttendanceDisplay() },
        { label: 'Promotion Status', value: document.getElementById('promotion_status').value || 'Not specified' }
    ];
    
    studentInfoDiv.innerHTML = studentInfo.map(item => `
        <div class="review-item">
            <div class="review-label">${item.label}</div>
            <div class="review-value">${item.value}</div>
        </div>
    `).join('');
    
    // Populate subjects from container (not template)
    const subjectsDiv = document.getElementById('reviewSubjects');
    const container = document.getElementById('subjectsContainer');
    const subjectEntries = container ? container.querySelectorAll('.subject-entry') : [];
    
    const subjectsHTML = Array.from(subjectEntries).map(entry => {
        const name = entry.querySelector('input[name="subject_name[]"]')?.value || '';
        const ca1 = entry.querySelector('input[name="ca1[]"]')?.value || '0';
        const ca2 = entry.querySelector('input[name="ca2[]"]')?.value || '0';
        const exam = entry.querySelector('input[name="exam[]"]')?.value || '0';
        const total = entry.querySelector('input[name="total[]"]')?.value || '0';
        const grade = entry.querySelector('input[name="grade[]"]')?.value || '';
        
        if (name) {
            return `
                <div class="review-subject">
                    <div><strong>${name}</strong></div>
                    <div>CA1: ${ca1}/30 | CA2: ${ca2}/30 | Exam: ${exam}/40</div>
                    <div><strong>Total: ${total}/100 (${grade})</strong></div>
                </div>
            `;
        }
        return '';
    }).filter(html => html).join('');
    
    subjectsDiv.innerHTML = subjectsHTML;
}

async function handleFormSubmission(e) {
    e.preventDefault();
    console.log('Form submission triggered');
    
    if (!validateCurrentStep()) {
        console.log('Validation failed in form submission');
        return;
    }
    
    console.log('Validation passed, proceeding with save');
    
    // Show loading
    try {
        LoadingOverlay.show('Saving student data...');
    } catch (error) {
        console.log('LoadingOverlay not available, continuing without it');
    }
    
    try {
        // Collect form data
        const formData = collectFormData();
        console.log('Collected form data:', formData);
        
        // Validate form data has subjects
        if (!formData.subjects || formData.subjects.length === 0) {
            throw new Error('No valid subjects found. Please add at least one subject with name and score.');
        }
        
        // Save student
        console.log('Calling ApiService.createStudent with:', formData);
        const result = await ApiService.createStudent(formData);
        console.log('API result:', result);
        
        try { LoadingOverlay.hide(); } catch (e) { console.log('LoadingOverlay.hide failed'); }
        showSaveResult(true, 'Student saved successfully!', result);
        
        // Reset form after successful save
        setTimeout(() => {
            resetForm();
        }, 3000);
        
    } catch (error) {
        console.error('Save error details:', error);
        try { LoadingOverlay.hide(); } catch (e) { console.log('LoadingOverlay.hide failed in catch'); }
        
        const errorMessage = error.message || error.toString() || 'Unknown error occurred';
        console.log('Showing error message:', errorMessage);
        showSaveResult(false, errorMessage);
    }
}

function collectFormData() {
    // Student basic info - match the API expected format
    const formData = {
        school_id: parseInt(document.getElementById('school_id').value),
        student_number: document.getElementById('student_number').value.trim(),
        name: document.getElementById('student_name').value.trim(),
        class_name: document.getElementById('class_name').value.trim() || null,
        term: document.getElementById('term').value || null,
        sex: document.getElementById('sex').value || null,
        year_session: document.getElementById('year_session').value.trim() || null,
        teacher_name: document.getElementById('teacher_name').value.trim() || null,
        teacher_comment: document.getElementById('teacher_comment').value.trim() || null,
        number_in_class: document.getElementById('number_in_class').value ? parseInt(document.getElementById('number_in_class').value) : null,
        days_open: document.getElementById('days_open').value ? parseInt(document.getElementById('days_open').value) : null,
        days_present: document.getElementById('days_present').value ? parseInt(document.getElementById('days_present').value) : null,
        promotion_status: document.getElementById('promotion_status').value || null
    };
    
    // Collect subjects data from container (not from template)
    const container = document.getElementById('subjectsContainer');
    const subjectEntries = container ? container.querySelectorAll('.subject-entry') : [];
    const subjects = [];
    
    subjectEntries.forEach(entry => {
        const nameInput = entry.querySelector('input[name="subject_name[]"]');
        const ca1Input = entry.querySelector('input[name="ca1[]"]');
        const ca2Input = entry.querySelector('input[name="ca2[]"]');
        const examInput = entry.querySelector('input[name="exam[]"]');
        const totalInput = entry.querySelector('input[name="total[]"]');
        const gradeInput = entry.querySelector('input[name="grade[]"]');
        
        const subjectName = nameInput ? nameInput.value.trim() : '';
        const ca1 = ca1Input ? parseFloat(ca1Input.value) || 0 : 0;
        const ca2 = ca2Input ? parseFloat(ca2Input.value) || 0 : 0;
        const exam = examInput ? parseFloat(examInput.value) || 0 : 0;
        const total = totalInput ? parseFloat(totalInput.value) || (ca1 + ca2 + exam) : (ca1 + ca2 + exam);
        const grade = gradeInput ? gradeInput.value.trim() : '';
        
        if (subjectName && (ca1 > 0 || ca2 > 0 || exam > 0)) {
            subjects.push({
                name: subjectName,
                ca1: ca1,
                ca2: ca2,
                exam: exam,
                total: total,
                grade: grade || calculateGrade(total)
            });
        }
    });
    
    formData.subjects = subjects;
    
    return formData;
}

function showSaveResult(success, message, data = null) {
    const resultDiv = document.getElementById('saveResult');
    
    resultDiv.className = `result-message ${success ? 'success' : 'error'}`;
    
    let html = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 15px;">
            <i class="fas ${success ? 'fa-check-circle' : 'fa-exclamation-triangle'}" style="font-size: 2em;"></i>
            <h3 style="margin: 0;">${success ? 'Success!' : 'Error'}</h3>
        </div>
        <p>${message}</p>
    `;
    
    if (success && data) {
        html += `
            <div style="margin-top: 20px;">
                <button onclick="generatePDF(${data.id})" class="btn-primary" style="margin-right: 10px;">
                    <i class="fas fa-file-pdf"></i> Generate PDF
                </button>
                <a href="index.html" class="btn-secondary">
                    <i class="fas fa-home"></i> Go to Dashboard
                </a>
            </div>
        `;
    } else if (!success) {
        html += `
            <div style="margin-top: 20px;">
                <button onclick="hideResult()" class="btn-primary">
                    <i class="fas fa-retry"></i> Try Again
                </button>
            </div>
        `;
    }
    
    resultDiv.innerHTML = html;
    resultDiv.style.display = 'block';
    
    // Scroll to result
    resultDiv.scrollIntoView({ behavior: 'smooth' });
}

function hideResult() {
    const resultDiv = document.getElementById('saveResult');
    resultDiv.style.display = 'none';
}

async function generatePDF(studentId) {
    try {
        LoadingOverlay.show('Generating PDF...');
        await ApiService.generatePDF(studentId);
        showNotification('PDF generated successfully', 'success');
    } catch (error) {
        handleApiError(error);
    } finally {
        LoadingOverlay.hide();
    }
}

function resetForm() {
    // Reset to step 1
    hideStep(currentStep);
    currentStep = 1;
    showStep(currentStep);
    updateStepProgress();
    
    // Clear form
    const form = document.getElementById('manualEntryForm');
    form.reset();
    
    // Clear subjects and add one default
    const container = document.getElementById('subjectsContainer');
    container.innerHTML = '';
    addSubject();
    
    // Hide result
    hideResult();
}

function initializeValidation() {
    // Add real-time validation for student number
    const studentNumberInput = document.getElementById('student_number');
    if (studentNumberInput) {
        studentNumberInput.addEventListener('blur', async function() {
            const value = this.value.trim();
            if (value) {
                try {
                    // Check if student number already exists
                    const students = await ApiService.getStudents();
                    const existingStudent = students.find(s => s.student_number === value);
                    
                    if (existingStudent) {
                        this.style.borderColor = '#dc3545';
                        showNotification(`Student number ${value} already exists`, 'warning');
                    } else {
                        this.style.borderColor = '#28a745';
                    }
                } catch (error) {
                    // Ignore validation error if API is not available
                }
            }
        });
    }
}

// Test function to directly test save functionality
function testSaveFunction() {
    console.log('=== TEST SAVE FUNCTION CALLED ===');
    console.log('Current step:', currentStep);
    
    // Create a fake event object
    const fakeEvent = {
        preventDefault: () => console.log('preventDefault called')
    };
    
    // Call the form submission handler directly
    handleFormSubmission(fakeEvent);
}

// Direct save function that bypasses all validation
async function directSave() {
    console.log('=== DIRECT SAVE CALLED ===');
    
    try {
        const formData = {
            school_id: 1,
            student_number: 'TEST001',
            name: 'Test Student',
            class_name: 'Test Class',
            term: 'First Term',
            sex: 'Male',
            year_session: '2024/2025',
            teacher_name: 'Mr. Test Teacher',
            number_in_class: 30,
            days_open: 103,
            days_present: 101,
            promotion_status: 'Promoted',
            subjects: [
                { 
                    name: 'Mathematics', 
                    ca1: 25, 
                    ca2: 28, 
                    exam: 35, 
                    total: 88, 
                    grade: 'A' 
                }
            ]
        };
        
        console.log('Calling API with test data:', formData);
        const result = await ApiService.createStudent(formData);
        console.log('Direct save result:', result);
        alert('Direct save successful: ' + JSON.stringify(result));
        
    } catch (error) {
        console.error('Direct save error:', error);
        alert('Direct save failed: ' + error.message);
    }
}

// Debug function to check subject container contents
function debugSubjects() {
    const container = document.getElementById('subjectsContainer');
    console.log('Subjects container:', container);
    console.log('Subjects container HTML:', container ? container.innerHTML : 'null');
    
    const allSubjectEntries = document.querySelectorAll('.subject-entry');
    const containerSubjectEntries = container ? container.querySelectorAll('.subject-entry') : [];
    console.log('All subject entries found:', allSubjectEntries.length);
    console.log('Container subject entries found:', containerSubjectEntries.length);
    
    containerSubjectEntries.forEach((entry, i) => {
        const nameInput = entry.querySelector('input[name="subject_name[]"]');
        const scoreInput = entry.querySelector('input[name="score[]"]');
        console.log(`Entry ${i}:`, {
            name: nameInput ? nameInput.value : 'NO INPUT',
            score: scoreInput ? scoreInput.value : 'NO INPUT'
        });
    });
}

function showServerConnectionError() {
    const container = document.querySelector('.manual-entry-section');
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