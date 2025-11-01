// API utility functions
class API {
    constructor(baseURL = CONFIG.API_BASE_URL) {
        this.baseURL = baseURL;
        this.timeout = CONFIG.TIMEOUT;
    }

    // Generic fetch wrapper with error handling
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            timeout: this.timeout
        };

        // Remove Content-Type for FormData
        if (options.body instanceof FormData) {
            delete defaultOptions.headers['Content-Type'];
        }

        const config = { ...defaultOptions, ...options };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);

            const response = await fetch(url, {
                ...config,
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP Error: ${response.status}`);
            }

            // Check if response is JSON
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            
            return response;
        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('Request timed out');
            }
            throw error;
        }
    }

    // GET request
    async get(endpoint, params = {}) {
        const url = new URL(`${this.baseURL}${endpoint}`);
        Object.keys(params).forEach(key => {
            if (params[key] !== undefined && params[key] !== null) {
                url.searchParams.append(key, params[key]);
            }
        });

        return this.request(url.pathname + url.search, {
            method: 'GET'
        });
    }

    // POST request
    async post(endpoint, data = {}, isFormData = false) {
        const options = {
            method: 'POST',
            body: isFormData ? data : JSON.stringify(data)
        };

        return this.request(endpoint, options);
    }

    // PUT request
    async put(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    // DELETE request
    async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }

    // Download file
    async downloadFile(endpoint, filename) {
        const response = await this.request(endpoint, { method: 'GET' });
        
        if (response instanceof Response) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }
    }
}

// Create API instance
const api = new API();

// Specific API functions
const ApiService = {
    // Stats endpoint (replaces health check)
    async getStats() {
        return api.get(CONFIG.ENDPOINTS.STATS);
    },

    // Schools
    async getSchools() {
        return api.get(CONFIG.ENDPOINTS.SCHOOLS);
    },

    async createSchool(schoolData) {
        return api.post(CONFIG.ENDPOINTS.SCHOOLS, schoolData);
    },

    // Students
    async getStudents(params = {}) {
        return api.get(CONFIG.ENDPOINTS.STUDENTS, params);
    },

    async getStudent(studentId) {
        return api.get(`${CONFIG.ENDPOINTS.STUDENTS}/${studentId}`);
    },

    async deleteStudent(studentId) {
        return api.delete(`${CONFIG.ENDPOINTS.STUDENTS}/${studentId}`);
    },

    async createStudent(studentData) {
        return api.post('/api/students-with-results', studentData);
    },

    // Subjects
    async getSubjects() {
        return api.get(CONFIG.ENDPOINTS.SUBJECTS);
    },

    // CSV Upload
    async uploadCSV(formData) {
        return api.post(CONFIG.ENDPOINTS.UPLOAD_CSV, formData, true);
    },

    // File Downloads
    async downloadTemplate() {
        return api.downloadFile(CONFIG.ENDPOINTS.DOWNLOAD_TEMPLATE, 'student_template.csv');
    },

    // PDF Preview
    async previewPDF(studentId) {
        try {
            console.log('API: Starting PDF preview for student:', studentId);
            const endpoint = `${CONFIG.ENDPOINTS.GENERATE_PDF}/${studentId}`;
            console.log('API: PDF preview endpoint:', endpoint);
            
            const response = await api.request(endpoint, { method: 'GET' });
            console.log('API: PDF preview response received:', response);
            
            if (response instanceof Response) {
                console.log('API: Response is valid, creating blob for preview...');
                const blob = await response.blob();
                console.log('API: Blob created for preview, size:', blob.size, 'type:', blob.type);
                
                if (blob.size === 0) {
                    throw new Error('PDF file is empty');
                }
                
                // Create blob URL for preview
                const url = window.URL.createObjectURL(blob);
                
                // Open PDF in new window/tab for preview
                const previewWindow = window.open(url, '_blank');
                
                if (!previewWindow) {
                    // If popup blocked, fallback to download
                    console.log('API: Popup blocked, falling back to download');
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `student_${studentId}_result_preview.pdf`;
                    a.style.display = 'none';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                } else {
                    console.log('API: PDF preview opened in new window');
                    
                    // Clean up URL after window is loaded or closed
                    previewWindow.onload = () => {
                        setTimeout(() => {
                            window.URL.revokeObjectURL(url);
                            console.log('API: Preview blob URL cleaned up after load');
                        }, 1000);
                    };
                    
                    // Also clean up if user closes the preview window quickly
                    setTimeout(() => {
                        if (previewWindow.closed) {
                            window.URL.revokeObjectURL(url);
                            console.log('API: Preview blob URL cleaned up after timeout');
                        }
                    }, 30000); // 30 seconds timeout
                }
                
                return { success: true, preview: true };
            } else {
                throw new Error('Invalid response received from server');
            }
        } catch (error) {
            console.error('API: PDF preview error:', error);
            throw error;
        }
    },

    // PDF Generation
    async generatePDF(studentId) {
        try {
            console.log('API: Starting PDF generation for student:', studentId);
            const endpoint = `${CONFIG.ENDPOINTS.GENERATE_PDF}/${studentId}`;
            console.log('API: PDF endpoint:', endpoint);
            
            const response = await api.request(endpoint, { method: 'GET' });
            console.log('API: PDF response received:', response);
            
            if (response instanceof Response) {
                console.log('API: Response is valid, creating blob...');
                const blob = await response.blob();
                console.log('API: Blob created, size:', blob.size, 'type:', blob.type);
                
                if (blob.size === 0) {
                    throw new Error('PDF file is empty');
                }
                
                // Get student name for filename if available
                let filename = `student_${studentId}_result.pdf`;
                
                // Check if Content-Disposition header has filename
                const disposition = response.headers.get('Content-Disposition');
                if (disposition) {
                    console.log('API: Content-Disposition header:', disposition);
                    const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
                    if (filenameMatch) {
                        filename = filenameMatch[1].replace(/['"]/g, '');
                    }
                }
                
                console.log('API: Using filename:', filename);
                
                // Create download link and trigger download
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';
                
                console.log('API: Creating download link...');
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                console.log('API: Download triggered successfully');
                
                // Clean up the URL after a short delay
                setTimeout(() => {
                    window.URL.revokeObjectURL(url);
                    console.log('API: Blob URL cleaned up');
                }, 1000);
                
                return { success: true, filename: filename };
            } else {
                throw new Error('Invalid response received from server');
            }
        } catch (error) {
            console.error('API: PDF generation error:', error);
            throw error;
        }
    },

    // Batch PDF Generation (ZIP file)
    async generateBatchPDF(studentIds) {
        try {
            console.log('API: Starting batch PDF generation for students:', studentIds);
            const endpoint = '/api/generate-batch-pdf';
            console.log('API: Batch PDF endpoint:', endpoint);
            
            const response = await api.request(endpoint, { 
                method: 'POST',
                body: JSON.stringify(studentIds),
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            console.log('API: Batch PDF response received:', response);
            
            if (response instanceof Response) {
                console.log('API: Response is valid, creating ZIP blob...');
                const blob = await response.blob();
                console.log('API: ZIP Blob created, size:', blob.size, 'type:', blob.type);
                
                if (blob.size === 0) {
                    throw new Error('ZIP file is empty');
                }
                
                // Get filename from header or use default
                let filename = 'student_results.zip';
                const disposition = response.headers.get('Content-Disposition');
                if (disposition) {
                    console.log('API: Content-Disposition header:', disposition);
                    const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
                    if (filenameMatch) {
                        filename = filenameMatch[1].replace(/['"]/g, '');
                    }
                }
                
                console.log('API: Using ZIP filename:', filename);
                
                // Create download link and trigger download
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';
                
                console.log('API: Creating ZIP download link...');
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                console.log('API: ZIP download triggered successfully');
                
                // Clean up the URL after a short delay
                setTimeout(() => {
                    window.URL.revokeObjectURL(url);
                    console.log('API: ZIP Blob URL cleaned up');
                }, 1000);
                
                return { success: true, filename: filename, count: studentIds.length };
            } else {
                throw new Error('Invalid response received from server');
            }
        } catch (error) {
            console.error('API: Batch PDF generation error:', error);
            throw error;
        }
    }
};

// Error handler utility
function handleApiError(error, showNotification = true) {
    console.error('API Error:', error);
    
    let message = 'An error occurred';
    
    if (error.message.includes('Failed to fetch')) {
        message = 'Unable to connect to server. Please check your connection.';
    } else if (error.message.includes('timed out')) {
        message = 'Request timed out. Please try again.';
    } else {
        message = error.message;
    }
    
    if (showNotification) {
        showNotification(message, 'error');
    }
    
    return message;
}

// Utility function for showing notifications
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());

    // Create new notification
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icon = type === 'error' ? 'fas fa-exclamation-circle' : 
                 type === 'success' ? 'fas fa-check-circle' : 
                 'fas fa-info-circle';
    
    notification.innerHTML = `
        <i class="${icon}"></i>
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="background: none; border: none; color: inherit; font-size: 1.2em; cursor: pointer; margin-left: 10px;">&times;</button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Loading overlay utility
const LoadingOverlay = {
    show(message = 'Processing...') {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            const loadingText = overlay.querySelector('p');
            if (loadingText) {
                loadingText.textContent = message;
            }
            overlay.style.display = 'flex';
        }
    },
    
    hide() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.display = 'none';
        }
    }
};