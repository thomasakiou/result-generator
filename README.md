# Student Result Generator

A comprehensive web-based application for generating and managing student results with CSV import functionality, PostgreSQL database storage, and PDF generation capabilities.

## Architecture

This application follows a **separated backend/frontend architecture**:

- **Backend**: Python Flask API server with PostgreSQL database
- **Frontend**: Static HTML/CSS/JavaScript files communicating via REST API
- **Database**: PostgreSQL with proper relational schema
- **API**: RESTful endpoints with CORS support for frontend-backend communication

## Features

### Core Functionality
- **CSV Import**: Upload student data and results via CSV files
- **Database Storage**: PostgreSQL database with SQLAlchemy ORM for data persistence
- **PDF Generation**: Generate professional student result PDFs using ReportLab
- **Batch Processing**: Generate multiple student results simultaneously
- **School Management**: Manage multiple schools and their students
- **Result Management**: View, download, and print student results
- **Manual Entry**: Add individual students through web forms
- **API-First Design**: Complete separation of backend and frontend

### User Interface
- **Dashboard**: Overview of schools, students, and results
- **CSV Upload Interface**: Easy file upload with template download
- **Manual Entry Form**: Step-by-step student data entry
- **Student Management**: View student details and their result history
- **Responsive Design**: Works on desktop and mobile devices

## Installation

### Prerequisites
- Python 3.8 or higher
- PostgreSQL 12 or higher
- pip (Python package installer)

### Database Setup

1. **Install PostgreSQL**
   - Download and install PostgreSQL from https://www.postgresql.org/
   - Create a database for the application

2. **Configure Database Connection**
   Create a `.env` file in the `backend/` directory:
   ```env
   DATABASE_URL=postgresql://username:password@localhost/result_generator
   SECRET_KEY=your-secret-key-here
   FLASK_ENV=development
   ```

### Backend Setup

1. **Navigate to backend directory**
   ```bash
   cd backend
   ```

2. **Create a virtual environment** (recommended)
   ```bash
   python -m venv venv
   
   # On Windows:
   venv\Scripts\activate
   
   # On macOS/Linux:
   source venv/bin/activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Initialize database**
   ```bash
   python -c "from app import create_app, db; app = create_app(); app.app_context().push(); db.create_all()"
   ```

5. **Run the backend server**
   ```bash
   python app.py
   ```
   The API server will start on `http://localhost:5000`

### Frontend Setup

1. **Serve frontend files**
   You can use any static file server. Options include:
   
   **Option 1: Python's built-in server**
   ```bash
   cd frontend
   python -m http.server 3000
   ```
   
   **Option 2: Node.js http-server (if you have Node.js)**
   ```bash
   cd frontend
   npx http-server -p 3000 -c-1
   ```
   
   **Option 3: Live Server extension in VS Code**
   - Install the Live Server extension
   - Right-click on `frontend/index.html` and select "Open with Live Server"

2. **Access the application**
   - Frontend: `http://localhost:3000` (or the port your server uses)
   - Backend API: `http://localhost:5000`

### Configuration

The frontend is configured to connect to the backend API via the `frontend/js/config.js` file. Update the API base URL if needed:

```javascript
const CONFIG = {
    API_BASE_URL: 'http://localhost:5000',
    // ... other settings
};
```

## Usage Guide

### 1. CSV Upload Method

#### Step 1: Download Template
- Go to the "Upload CSV" page
- Click "Download CSV Template" to get the correct format
- Open the template in Excel or any spreadsheet application

#### Step 2: Prepare Your Data
The CSV file must include the following columns:

**Required Student Information:**
- `student_number`: Unique identifier for each student
- `name`: Student's full name
- `sex`: Male/Female
- `class_name`: Student's class (e.g., Grade 10A)
- `term`: Academic term
- `year_session`: Academic year (e.g., 2023/2024)
- `teacher_name`: Class teacher's name
- `teacher_comment`: Teacher's remarks
- `promotion_status`: Promoted/Not Promoted
- `days_open`: Total school days
- `days_present`: Days student attended
- `number_in_class`: Position in class

**Subject Score Columns (repeat for each subject):**
- `subject_name_1`: First subject name
- `ca1_1`: First continuous assessment score (0-30)
- `ca2_1`: Second continuous assessment score (0-30)
- `exam_1`: Examination score (0-70)
- `subject_name_2`: Second subject name
- `ca1_2, ca2_2, exam_2`: Scores for second subject
- Continue this pattern for additional subjects

#### Step 3: Upload File
- Select your school (or use default)
- Choose your prepared CSV file
- Click "Upload & Process"
- Wait for confirmation message

### 2. Manual Entry Method
- Access the manual entry form via "Manual Entry" in navigation
- Fill in student details and scores manually
- Generate individual PDF results

### 3. Managing Results

#### Dashboard Overview
- View total schools, students, and results
- Quick access to all major functions
- Recent students list with action buttons

#### Individual Student Actions
- **View**: See student details and result history
- **Generate PDF**: Create result PDF for latest result
- **Delete**: Remove student and all their data

#### Batch Operations
- Select multiple students using checkboxes
- Click "Generate Selected PDFs" for bulk PDF creation
- All selected student results will open in separate tabs

## CSV Template Structure

### Sample Data Format
```csv
student_number,name,sex,class_name,term,year_session,teacher_name,teacher_comment,promotion_status,days_open,days_present,number_in_class,subject_name_1,ca1_1,ca2_1,exam_1,subject_name_2,ca1_2,ca2_2,exam_2
STU001,John Doe,Male,Grade 10A,First Term,2023/2024,Mr. Johnson,Good performance,Promoted,90,88,30,Mathematics,25,22,65,English Language,28,26,68
STU002,Jane Smith,Female,Grade 10B,First Term,2023/2024,Ms. Davis,Excellent student,Promoted,90,90,32,Mathematics,28,30,70,Chemistry,26,28,65
```

### Grading System
The system automatically calculates grades based on total scores:
- **A**: 75-100%
- **B**: 65-74%
- **C**: 50-64%
- **D**: 40-49%
- **F**: Below 40%

## File Structure

```
Result-Generator/
├── backend/                     # Backend API server
│   ├── app.py                  # Main Flask API application
│   ├── config.py               # Configuration classes
│   ├── requirements.txt        # Backend Python dependencies
│   ├── app/
│   │   ├── models.py          # PostgreSQL database models
│   │   └── csv_processor.py   # CSV processing logic
│   ├── uploads/               # CSV file uploads
│   ├── signatures/            # Teacher signature images  
│   ├── passport/              # Student photos
│   └── results/               # Generated PDF results
│
├── frontend/                    # Frontend static files
│   ├── index.html              # Main dashboard page
│   ├── upload.html             # CSV upload page
│   ├── manual-entry.html       # Manual student entry form
│   ├── css/
│   │   └── dashboard.css       # Comprehensive styling
│   └── js/
│       ├── config.js           # API configuration
│       ├── api.js              # API service layer
│       ├── dashboard.js        # Dashboard functionality
│       ├── upload.js           # Upload page functionality
│       └── manual-entry.js     # Manual entry functionality
│
├── requirements.txt             # Root dependencies file (references backend)
└── README.md                    # This documentation
```

## API Endpoints

The backend provides a comprehensive REST API:

### School Management
- `GET /api/schools` - Get all schools
- `POST /api/schools` - Create new school
- `PUT /api/schools/<id>` - Update school
- `DELETE /api/schools/<id>` - Delete school

### Student Management  
- `GET /api/students` - Get all students
- `POST /api/students` - Create new student
- `GET /api/students/<id>` - Get student details
- `PUT /api/students/<id>` - Update student
- `DELETE /api/students/<id>` - Delete student

### Subject Management
- `GET /api/subjects` - Get all subjects
- `POST /api/subjects` - Create new subject
- `DELETE /api/subjects/<id>` - Delete subject

### Result Management
- `GET /api/results` - Get all results
- `GET /api/results/<id>` - Get specific result
- `POST /api/results` - Create new result
- `DELETE /api/results/<id>` - Delete result

### CSV Operations
- `POST /api/upload-csv` - Upload and process CSV file
- `GET /api/download-template` - Download CSV template

### PDF Generation
- `GET /api/generate-pdf/<student_id>` - Generate student PDF
- `POST /api/generate-batch-pdfs` - Generate multiple PDFs

### Statistics
- `GET /api/stats` - Get dashboard statistics

## Database Schema

### Tables
1. **School**: School information (name, address, contact details)
2. **Student**: Student records (linked to school)
3. **Subject**: Subject definitions
4. **Result**: Academic term results (linked to student)
5. **Score**: Individual subject scores (linked to result and subject)

### Relationships
- One school can have many students
- One student can have many results (different terms)
- One result can have many scores (different subjects)
- One subject can be linked to many scores

## Troubleshooting

### Common Issues

1. **CSV Upload Fails**
   - Check file format (.csv extension)
   - Verify all required columns are present
   - Ensure subject columns follow naming pattern
   - Check for empty rows or invalid data

2. **PDF Generation Issues**
   - Verify result data exists in database
   - Check file permissions for upload directories
   - Ensure all required data fields are populated

### Database Errors
   - Ensure PostgreSQL is running
   - Verify database connection string in `.env` file
   - Check database user permissions
   - Run database initialization command if tables are missing

### Frontend-Backend Connection Issues
   - Verify backend server is running on port 5000
   - Check CORS configuration in backend
   - Ensure API base URL is correct in `frontend/js/config.js`
   - Check browser console for API errors

### Data Validation
- Student numbers must be unique
- Scores should be numeric values
- Required fields cannot be empty
- Subject names should not contain special characters

## Customization

### Modifying Grading System
Edit the `get_grade()` method in `models.py` to change grade boundaries.

### PDF Layout Changes
Modify the PDF generation functions in `app.py` to customize result sheet appearance.

### Adding New Fields
1. Update database models in `models.py`
2. Modify CSV processor in `csv_processor.py`
3. Update templates to display new fields

## Security Considerations

- File uploads are restricted to CSV format
- User input is validated before database insertion
- SQL injection protection via SQLAlchemy ORM
- File paths are secured using `secure_filename()`

## Support

For issues, questions, or contributions:
1. Check the troubleshooting section above
2. Review error messages for specific guidance
3. Ensure all dependencies are correctly installed
4. Verify CSV format matches the template exactly

## License

This project is available for educational and commercial use. Please ensure compliance with any institutional policies when deploying.

## Deployment

### Production Deployment

1. **Backend Deployment**
   - Use a production WSGI server like Gunicorn or uWSGI
   - Configure PostgreSQL for production
   - Set up proper environment variables
   - Enable SSL/HTTPS for API endpoints

2. **Frontend Deployment**
   - Serve static files via Nginx or Apache
   - Update API base URL for production backend
   - Enable gzip compression
   - Configure proper caching headers

### Development vs Production

- **Development**: SQLite + simple servers (for testing)
- **Production**: PostgreSQL + proper web servers + SSL

## Migration from Legacy Version

If upgrading from the original SQLite version:

1. **Data Export**: Export existing data from SQLite
2. **Database Migration**: Set up PostgreSQL and import data
3. **Code Update**: Use the new separated architecture
4. **Configuration**: Update connection strings and endpoints

---

**Version**: 3.0.0  
**Last Updated**: December 2024  
**Python Version**: 3.8+  
**Framework**: Flask 3.0.3  
**Database**: PostgreSQL 12+  
**Architecture**: Separated Backend/Frontend with REST API