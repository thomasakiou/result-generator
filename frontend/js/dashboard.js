// Dashboard JavaScript
document.addEventListener('DOMContentLoaded', function() {
    initializeDashboard();
});

async function initializeDashboard() {
    try {
        // Load dashboard data
        await Promise.all([
            loadStats(),
            loadSchools(),
            loadStudents()
        ]);
        
        // Initialize event handlers
        initializeEventHandlers();
        
    } catch (error) {
        handleApiError(error);
        showOfflineMessage();
    }
}

async function loadStats() {
    try {
        const stats = await ApiService.getStats();

        // Update stats display
        document.getElementById('schoolsCount').textContent = stats.total_schools || 0;
        document.getElementById('studentsCount').textContent = stats.total_students || 0;
        document.getElementById('resultsCount').textContent = stats.total_results || 0;
        
    } catch (error) {
        console.error('Error loading stats:', error);
        // Set default values
        document.getElementById('schoolsCount').textContent = '0';
        document.getElementById('studentsCount').textContent = '0';
        document.getElementById('resultsCount').textContent = '0';
    }
}

async function loadSchools() {
    const container = document.getElementById('schoolsContainer');
    
    try {
        const schools = await ApiService.getSchools();
        
        if (schools.length > 0) {
            const schoolsGrid = document.createElement('div');
            schoolsGrid.className = 'schools-grid';
            
            schools.forEach(school => {
                const schoolCard = document.createElement('div');
                schoolCard.className = 'school-card';
                schoolCard.innerHTML = `
                    <h3>${school.name}</h3>
                    <p><i class="fas fa-map-marker-alt"></i> ${school.address || 'No address provided'}</p>
                    <p><i class="fas fa-envelope"></i> ${school.email || 'No email provided'}</p>
                    <p><i class="fas fa-phone"></i> ${school.phone || 'No phone provided'}</p>
                    <div class="school-actions">
                        <button class="btn-small" onclick="viewSchoolStudents(${school.id})">
                            View Students
                        </button>
                    </div>
                `;
                schoolsGrid.appendChild(schoolCard);
            });
            
            container.innerHTML = '';
            container.appendChild(schoolsGrid);
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-school fa-3x"></i>
                    <h3>No Schools Found</h3>
                    <p>Upload a CSV file to add schools and students</p>
                </div>
            `;
        }
    } catch (error) {
        handleApiError(error);
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle fa-3x"></i>
                <h3>Error Loading Schools</h3>
                <p>Unable to load school data</p>
            </div>
        `;
    }
}

async function loadStudents() {
    const container = document.getElementById('studentsContainer');
    
    try {
        const [students, schools] = await Promise.all([
            ApiService.getStudents({ per_page: 20 }), // Load first 20 students
            ApiService.getSchools() // Load schools to get names
        ]);
        
        // Create a map of school ID to school name
        const schoolMap = {};
        schools.forEach(school => {
            schoolMap[school.id] = school.name;
        });
        
        if (students.length > 0) {
            const table = document.createElement('div');
            table.className = 'students-table';
            
            let tableHTML = `
                <table>
                    <thead>
                        <tr>
                            <th><input type="checkbox" id="selectAll"></th>
                            <th>Student #</th>
                            <th>Name</th>
                            <th>Class</th>
                            <th>Sex</th>
                            <th>School</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            students.forEach(student => {
                const schoolName = schoolMap[student.school_id] || 'Unknown School';
                tableHTML += `
                    <tr>
                        <td><input type="checkbox" class="student-checkbox" value="${student.id}"></td>
                        <td>${student.student_number}</td>
                        <td>${student.name}</td>
                        <td>${student.class_name || '-'}</td>
                        <td>${student.sex || '-'}</td>
                        <td>${schoolName}</td>
                        <td>
                            <div class="action-buttons-small">
                                <button class="btn-small preview" onclick="previewPDF(${student.id})" title="Preview PDF">
                                    <i class="fas fa-eye"></i>
                                </button>
                                <button class="btn-small generate" onclick="generatePDF(${student.id})" title="Download PDF">
                                    <i class="fas fa-download"></i>
                                </button>
                                <button class="btn-small view" onclick="viewStudent(${student.id})" title="View Details">
                                    <i class="fas fa-info-circle"></i>
                                </button>
                                <button class="btn-small delete" onclick="deleteStudent(${student.id})" title="Delete Student">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            });
            
            tableHTML += `
                    </tbody>
                </table>
            `;
            
            table.innerHTML = tableHTML;
            container.innerHTML = '';
            container.appendChild(table);
            
            // Initialize checkbox handlers after table is rendered
            initializeCheckboxHandlers();
            
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-users fa-3x"></i>
                    <h3>No Students Found</h3>
                    <p>Upload a CSV file or add students manually to get started</p>
                </div>
            `;
        }
    } catch (error) {
        handleApiError(error);
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle fa-3x"></i>
                <h3>Error Loading Students</h3>
                <p>Unable to load student data</p>
            </div>
        `;
    }
}

function initializeEventHandlers() {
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
    
    // Initialize modal
    initializeModal();
}

function initializeCheckboxHandlers() {
    const selectAllCheckbox = document.getElementById('selectAll');
    const studentCheckboxes = document.querySelectorAll('.student-checkbox');
    
    if (selectAllCheckbox) {
        selectAllCheckbox.addEventListener('change', function() {
            studentCheckboxes.forEach(checkbox => {
                checkbox.checked = this.checked;
            });
        });
    }
    
    // Update select all when individual checkboxes change
    studentCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const checkedCount = document.querySelectorAll('.student-checkbox:checked').length;
            if (selectAllCheckbox) {
                selectAllCheckbox.checked = checkedCount === studentCheckboxes.length;
                selectAllCheckbox.indeterminate = checkedCount > 0 && checkedCount < studentCheckboxes.length;
            }
        });
    });
}

async function viewStudent(studentId) {
    try {
        LoadingOverlay.show('Loading student details...');
        const student = await ApiService.getStudent(studentId);
        
        displayStudentModal(student);
    } catch (error) {
        handleApiError(error);
    } finally {
        LoadingOverlay.hide();
    }
}

function displayStudentModal(student) {
    const modal = document.getElementById('studentModal');
    const detailsDiv = document.getElementById('studentDetails');
    
    let html = `
        <div class="student-info">
            <h3>${student.name}</h3>
            <p><strong>Student Number:</strong> ${student.student_number}</p>
            <p><strong>Class:</strong> ${student.class_name || 'Not specified'}</p>
            <p><strong>Sex:</strong> ${student.sex || 'Not specified'}</p>
            <p><strong>School ID:</strong> ${student.school_id}</p>
        </div>
        <div class="result-actions">
            <button onclick="previewPDF(${student.id})" class="action-btn secondary">
                <i class="fas fa-eye"></i> Preview PDF Report
            </button>
            <button onclick="generatePDF(${student.id})" class="action-btn primary">
                <i class="fas fa-download"></i> Download PDF Report
            </button>
        </div>
    `;
    
    detailsDiv.innerHTML = html;
    modal.style.display = 'block';
}

async function previewPDF(studentId) {
    try {
        console.log('Previewing PDF for student ID:', studentId);
        LoadingOverlay.show('Loading PDF preview...');
        
        const result = await ApiService.previewPDF(studentId);
        console.log('PDF preview result:', result);
        
        showNotification('PDF preview opened in new window', 'success');
    } catch (error) {
        console.error('PDF preview error:', error);
        handleApiError(error);
    } finally {
        LoadingOverlay.hide();
    }
}

async function generatePDF(studentId) {
    try {
        console.log('Generating PDF for student ID:', studentId);
        LoadingOverlay.show('Generating PDF...');
        
        const result = await ApiService.generatePDF(studentId);
        console.log('PDF generation result:', result);
        
        showNotification('PDF generated successfully', 'success');
    } catch (error) {
        console.error('PDF generation error:', error);
        handleApiError(error);
    } finally {
        LoadingOverlay.hide();
    }
}

async function generateBatchResults() {
    const checkedBoxes = document.querySelectorAll('.student-checkbox:checked');
    if (checkedBoxes.length === 0) {
        showNotification('Please select at least one student.', 'error');
        return;
    }
    
    const studentIds = Array.from(checkedBoxes).map(cb => parseInt(cb.value));
    console.log('Selected student IDs for batch generation:', studentIds);
    
    if (!confirm(`Generate a ZIP file containing PDFs for ${studentIds.length} selected students?\n\nThis will create one ZIP download with all PDFs inside.`)) {
        return;
    }
    
    try {
        LoadingOverlay.show(`Generating ZIP file with ${studentIds.length} PDFs... This may take a moment.`);
        
        // Use the new batch PDF API that creates a ZIP file
        const result = await ApiService.generateBatchPDF(studentIds);
        
        // Show success message
        showNotification(`Successfully created ZIP file with ${result.count} PDFs! Check your downloads folder for "${result.filename}".`, 'success');
        
        // Uncheck all checkboxes
        checkedBoxes.forEach(checkbox => checkbox.checked = false);
        const selectAllCheckbox = document.getElementById('selectAll');
        if (selectAllCheckbox) {
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = false;
        }
        
    } catch (error) {
        console.error('Batch PDF generation error:', error);
        
        // Fallback to individual downloads if ZIP fails
        if (confirm('ZIP generation failed. Would you like to try downloading individual PDFs instead?')) {
            await generateBatchResultsIndividual(studentIds);
        } else {
            handleApiError(error);
        }
    } finally {
        LoadingOverlay.hide();
    }
}

// Fallback function for individual downloads
async function generateBatchResultsIndividual(studentIds) {
    try {
        LoadingOverlay.show('Generating individual PDFs... Please wait and allow downloads.');
        
        let successCount = 0;
        let errorCount = 0;
        
        // Generate PDFs one by one with proper error handling
        for (let i = 0; i < studentIds.length; i++) {
            const studentId = studentIds[i];
            
            try {
                LoadingOverlay.show(`Generating PDF ${i + 1}/${studentIds.length} for Student #${studentId}`);
                console.log(`Generating PDF ${i + 1}/${studentIds.length} for student:`, studentId);
                
                await ApiService.generatePDF(studentId);
                successCount++;
                console.log(`Successfully generated PDF for student ${studentId}`);
                
                // Wait between downloads to help browser process them
                if (i < studentIds.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }
                
            } catch (error) {
                console.error(`Failed to generate PDF for student ${studentId}:`, error);
                errorCount++;
                
                // Wait a bit before trying next student
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
        
        // Show final results
        if (successCount > 0) {
            showNotification(`Successfully generated ${successCount} individual PDFs! ${errorCount > 0 ? `${errorCount} failed.` : ''} Check your downloads folder.`, 
                           errorCount === 0 ? 'success' : 'warning');
        } else {
            showNotification('Failed to generate any PDFs. Please check if students have results.', 'error');
        }
        
    } catch (error) {
        console.error('Individual PDF generation error:', error);
        handleApiError(error);
    }
}

// Removed unused modal functions - using simplified batch download approach

async function deleteStudent(studentId) {
    if (!confirm('Are you sure you want to delete this student and all their results?')) {
        return;
    }
    
    try {
        LoadingOverlay.show('Deleting student...');
        await ApiService.deleteStudent(studentId);
        showNotification('Student deleted successfully', 'success');
        
        // Reload the students list
        await loadStudents();
        await loadStats(); // Update stats
    } catch (error) {
        handleApiError(error);
    } finally {
        LoadingOverlay.hide();
    }
}

function viewSchoolStudents(schoolId) {
    // Filter students by school (you can implement this as needed)
    console.log('View students for school:', schoolId);
    // For now, just scroll to students section
    document.querySelector('.students-section').scrollIntoView({
        behavior: 'smooth'
    });
}

function initializeModal() {
    const modal = document.getElementById('studentModal');
    const closeBtn = document.querySelector('.close');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', function() {
            modal.style.display = 'none';
        });
    }
    
    window.addEventListener('click', function(event) {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

function showOfflineMessage() {
    const container = document.querySelector('.container');
    if (container) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 100px 20px;">
                <i class="fas fa-exclamation-triangle fa-5x" style="color: #dc3545; margin-bottom: 30px;"></i>
                <h2>Unable to Connect</h2>
                <p>Cannot connect to the backend server. Please ensure:</p>
                <ul style="text-align: left; display: inline-block; margin: 20px 0;">
                    <li>The backend server is running on port 8000</li>
                    <li>PostgreSQL database is configured and running</li>
                    <li>CORS is properly configured</li>
                    <li>Check the browser console for detailed errors</li>
                </ul>
                <button onclick="location.reload()" class="action-btn primary">
                    <i class="fas fa-refresh"></i> Retry Connection
                </button>
            </div>
        `;
    }
}