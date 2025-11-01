// Configuration file for API endpoints
const CONFIG = {
    // Backend API base URL - change this to match your backend deployment
    API_BASE_URL: 'http://localhost:8000',
    
    // API endpoints
    ENDPOINTS: {
        STATS: '/api/stats',
        SCHOOLS: '/api/schools',
        STUDENTS: '/api/students',
        SUBJECTS: '/api/subjects',
        UPLOAD_CSV: '/api/upload-csv',
        DOWNLOAD_TEMPLATE: '/api/download-template',
        GENERATE_PDF: '/api/generate-pdf'
    },
    
    // Request timeout in milliseconds
    TIMEOUT: 30000,
    
    // File upload limits
    MAX_FILE_SIZE: 16 * 1024 * 1024, // 16MB
    
    // Pagination settings
    STUDENTS_PER_PAGE: 50
};