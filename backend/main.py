"""
FastAPI Backend for Student Result Generator with PostgreSQL
"""
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
import io
import os
import pandas as pd
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from utils import secure_filename

# Import database and models
from database import get_db_session, init_database
from models_and_processors.models import School, Student, Subject, Result, Score, init_database_data
from models_and_processors.csv_processor import CSVProcessor
from config import config

# Import ReportLab for PDF generation
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch

# Get configuration
env = os.environ.get('APP_ENV', 'development')
app_config = config[env]

def get_grade_from_score(score):
    """Calculate grade from score"""
    if score >= 90: return 'A+'
    elif score >= 85: return 'A'
    elif score >= 80: return 'A-'
    elif score >= 75: return 'B+'
    elif score >= 70: return 'B'
    elif score >= 65: return 'B-'
    elif score >= 60: return 'C+'
    elif score >= 55: return 'C'
    elif score >= 50: return 'C-'
    elif score >= 45: return 'D+'
    elif score >= 40: return 'D'
    else: return 'F'

def find_logo_image():
    """Find school logo in static directory"""
    logo_dir = "logos"
    os.makedirs(logo_dir, exist_ok=True)
    
    print(f"Looking for logo in directory: {os.path.abspath(logo_dir)}")
    try:
        files = os.listdir(logo_dir)
        print(f"Files in logo directory: {files}")
        
        # Look for any image file that contains 'logo' in the name
        for filename in files:
            if filename.lower().startswith('logo') and filename.lower().endswith(('.png', '.jpg', '.jpeg', '.gif', '.bmp')):
                logo_path = os.path.join(logo_dir, filename)
                print(f"Found logo: {logo_path}")
                return logo_path
    except Exception as e:
        print(f"Error reading logo directory: {e}")
    
    print("No logo found")
    return None

def find_passport_image(student):
    """Find student passport in static directory based on student number"""
    passport_dir = "passports"
    os.makedirs(passport_dir, exist_ok=True)
    
    student_number = student.student_number if hasattr(student, 'student_number') else str(student)
    print(f"Looking for passport for student {student_number} (ID: {student.id if hasattr(student, 'id') else 'N/A'}) in directory: {os.path.abspath(passport_dir)}")
    try:
        files = os.listdir(passport_dir)
        print(f"Files in passport directory: {files}")
        
        # Look for image file with student number as filename (preferred)
        for filename in files:
            name_without_ext = os.path.splitext(filename)[0]
            if name_without_ext == str(student_number) and filename.lower().endswith(('.png', '.jpg', '.jpeg', '.gif', '.bmp')):
                passport_path = os.path.join(passport_dir, filename)
                print(f"Found passport for student {student_number}: {passport_path}")
                return passport_path
                
        # Fallback: Look for image file with student ID as filename
        if hasattr(student, 'id'):
            for filename in files:
                name_without_ext = os.path.splitext(filename)[0]
                if name_without_ext == str(student.id) and filename.lower().endswith(('.png', '.jpg', '.jpeg', '.gif', '.bmp')):
                    passport_path = os.path.join(passport_dir, filename)
                    print(f"Found passport for student ID {student.id}: {passport_path}")
                    return passport_path
    except Exception as e:
        print(f"Error reading passport directory: {e}")
    
    print(f"No passport found for student {student_number}")
    return None

def create_placeholder_box(width, height, text=""):
    """Create a placeholder box with black border for missing images"""
    from reportlab.graphics.shapes import Drawing, Rect, String
    from reportlab.graphics import renderPDF
    
    # Create a drawing with the specified dimensions
    d = Drawing(width, height)
    
    # Add a rectangle with black border
    rect = Rect(0, 0, width, height)
    rect.fillColor = colors.white
    rect.strokeColor = colors.black
    rect.strokeWidth = 1
    d.add(rect)
    
    # Add text if provided
    if text:
        text_obj = String(width/2, height/2, text)
        text_obj.textAnchor = 'middle'
        text_obj.fontSize = 8
        d.add(text_obj)
    
    return d

# Pydantic models for request/response
class SchoolCreate(BaseModel):
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None

class SchoolResponse(BaseModel):
    id: int
    name: str
    address: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    
    class Config:
        from_attributes = True

class StudentCreate(BaseModel):
    school_id: int
    student_number: str
    name: str
    class_name: Optional[str] = None
    sex: Optional[str] = None

class StudentResponse(BaseModel):
    id: int
    student_number: str
    name: str
    class_name: Optional[str]
    sex: Optional[str]
    school_id: int
    
    class Config:
        from_attributes = True

class SubjectCreate(BaseModel):
    name: str
    code: Optional[str] = None

class SubjectResponse(BaseModel):
    id: int
    name: str
    code: Optional[str]
    
    class Config:
        from_attributes = True

class SubjectScore(BaseModel):
    name: str
    ca1: Optional[float] = 0
    ca2: Optional[float] = 0
    exam: Optional[float] = 0
    total: Optional[float] = 0
    grade: Optional[str] = None

class StudentWithResults(BaseModel):
    school_id: int
    student_number: str
    name: str
    class_name: Optional[str] = None
    term: Optional[str] = None
    sex: Optional[str] = None
    year_session: Optional[str] = None
    teacher_name: Optional[str] = None
    teacher_comment: Optional[str] = None
    number_in_class: Optional[int] = None
    days_open: Optional[int] = None
    days_present: Optional[int] = None
    promotion_status: Optional[str] = None
    subjects: List[SubjectScore]

class ScoreCreate(BaseModel):
    result_id: int
    subject_id: int
    ca1: Optional[float] = 0
    ca2: Optional[float] = 0
    exam: Optional[float] = 0

class ScoreResponse(BaseModel):
    id: int
    result_id: int
    subject_id: int
    subject_name: Optional[str]
    ca1: float
    ca2: float
    exam: float
    total: float
    average: float
    grade: Optional[str]
    
    class Config:
        from_attributes = True

class ResultCreate(BaseModel):
    student_id: int
    term: str
    year_session: str
    teacher_name: Optional[str] = None
    teacher_comment: Optional[str] = None

class ResultResponse(BaseModel):
    id: int
    student_id: int
    term: str
    year_session: str
    teacher_name: Optional[str]
    teacher_comment: Optional[str]
    scores: List[ScoreResponse] = []
    
    class Config:
        from_attributes = True

def create_app():
    """Create and configure FastAPI application"""
    
    # Initialize database
    init_database()
    
    app = FastAPI(
        title="Student Result Generator API",
        description="FastAPI backend for managing student results with PostgreSQL",
        version="2.0.0",
        docs_url="/docs",
        redoc_url="/redoc"
    )
    
    # Configure CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_config.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Mount static files
    if os.path.exists("../frontend"):
        app.mount("/static", StaticFiles(directory="../frontend"), name="static")
    
    # Routes
    @app.get("/")
    async def root():
        return {"message": "Student Result Generator API", "version": "2.0.0", "database": "PostgreSQL"}
    
    @app.get("/api/stats")
    async def get_stats(db: Session = Depends(get_db_session)):
        """Get application statistics"""
        try:
            stats = {
                "total_schools": db.query(School).count(),
                "total_students": db.query(Student).count(),
                "total_subjects": db.query(Subject).count(),
                "total_results": db.query(Result).count(),
            }
            return stats
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    
    # School endpoints
    @app.get("/api/schools", response_model=List[SchoolResponse])
    async def get_schools(db: Session = Depends(get_db_session)):
        try:
            schools = db.query(School).all()
            return schools
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    


    @app.post("/api/schools", response_model=SchoolResponse)
    async def create_school(school: SchoolCreate, db: Session = Depends(get_db_session)):
        try:
            new_school = School(**school.dict())
            db.add(new_school)
            db.commit()
            db.refresh(new_school)
            return new_school
        except IntegrityError:
            db.rollback()
            raise HTTPException(status_code=400, detail="School with this name already exists")
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=str(e))
    


    @app.delete("/api/schools/{school_id}")
    async def delete_school(school_id: int, db: Session = Depends(get_db_session)):
        try:
            school = db.query(School).filter(School.id == school_id).first()
            if not school:
                raise HTTPException(status_code=404, detail="School not found")
            
            # Check if school has students
            student_count = db.query(Student).filter(Student.school_id == school_id).count()
            if student_count > 0:
                raise HTTPException(status_code=400, detail=f"Cannot delete school with {student_count} students")
            
            db.delete(school)
            db.commit()
            return {"message": "School deleted successfully"}
        except HTTPException:
            raise
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=str(e))



    # Student endpoints
    @app.get("/api/students", response_model=List[StudentResponse])
    async def get_students(school_id: Optional[int] = None, db: Session = Depends(get_db_session)):
        try:
            query = db.query(Student)
            if school_id:
                query = query.filter(Student.school_id == school_id)
            students = query.all()
            return students
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    



    @app.post("/api/students", response_model=StudentResponse)
    async def create_student(student: StudentCreate, db: Session = Depends(get_db_session)):
        try:
            # Check if school exists
            school = db.query(School).filter(School.id == student.school_id).first()
            if not school:
                raise HTTPException(status_code=404, detail="School not found")
            
            # Check if student number is unique
            existing_student = db.query(Student).filter(Student.student_number == student.student_number).first()
            if existing_student:
                raise HTTPException(status_code=400, detail="Student number already exists")
            
            new_student = Student(**student.dict())
            db.add(new_student)
            db.commit()
            db.refresh(new_student)
            return new_student
        except HTTPException:
            raise
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=str(e))

    @app.post("/api/students-with-results")
    async def create_student_with_results(student_data: StudentWithResults, db: Session = Depends(get_db_session)):
        try:
            # Check if school exists
            school = db.query(School).filter(School.id == student_data.school_id).first()
            if not school:
                raise HTTPException(status_code=404, detail="School not found")
            
            # Check if student number is unique
            existing_student = db.query(Student).filter(Student.student_number == student_data.student_number).first()
            if existing_student:
                raise HTTPException(status_code=400, detail="Student number already exists")
            
            # Create student
            new_student = Student(
                school_id=student_data.school_id,
                student_number=student_data.student_number,
                name=student_data.name,
                class_name=student_data.class_name,
                sex=student_data.sex
            )
            db.add(new_student)
            db.flush()  # Flush to get student ID
            
            # Create result record
            current_year = datetime.now().year
            term = student_data.term or "First Term"
            year_session = student_data.year_session or f"{current_year}/{current_year + 1}"
            
            new_result = Result(
                student_id=new_student.id,
                term=term,
                year_session=year_session,
                teacher_name=student_data.teacher_name or "Not specified",
                teacher_comment=student_data.teacher_comment or "No comment",
                promotion_status=student_data.promotion_status or "To be determined",
                days_open=student_data.days_open or 200,
                days_present=student_data.days_present or 190,
                number_in_class=student_data.number_in_class or 30
            )
            db.add(new_result)
            db.flush()  # Flush to get result ID
            
            # Process subjects and scores
            for subject_data in student_data.subjects:
                # Find or create subject
                subject = db.query(Subject).filter(Subject.name == subject_data.name).first()
                if not subject:
                    subject = Subject(name=subject_data.name, code=subject_data.name[:4].upper())
                    db.add(subject)
                    db.flush()
                
                # Create score record with total score-based grading
                total_score = (subject_data.ca1 + subject_data.ca2 + subject_data.exam)
                # Calculate average of the three components for storage
                average_score = (subject_data.ca1 + subject_data.ca2 + subject_data.exam) / 3
                
                score = Score(
                    result_id=new_result.id,
                    subject_id=subject.id,
                    ca1=subject_data.ca1,
                    ca2=subject_data.ca2,
                    exam=subject_data.exam,
                    total=total_score,
                    average=average_score,
                    grade=get_grade_from_score(score)
                )
                db.add(score)
            
            db.commit()
            db.refresh(new_student)
            db.refresh(new_result)
            
            return {
                "id": new_student.id,
                "student": new_student.to_dict(),
                "result_id": new_result.id,
                "message": "Student and results created successfully"
            }
            
        except HTTPException:
            raise
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=str(e))

    @app.get("/api/students/{student_id}", response_model=StudentResponse)
    async def get_student(student_id: int, db: Session = Depends(get_db_session)):
        try:
            student = db.query(Student).filter(Student.id == student_id).first()
            if not student:
                raise HTTPException(status_code=404, detail="Student not found")
            return student
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    




    @app.delete("/api/students/{student_id}")
    async def delete_student(student_id: int, db: Session = Depends(get_db_session)):
        try:
            student = db.query(Student).filter(Student.id == student_id).first()
            if not student:
                raise HTTPException(status_code=404, detail="Student not found")
            
            db.delete(student)
            db.commit()
            return {"message": "Student deleted successfully"}
        except HTTPException:
            raise
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=str(e))
    



    # Subject endpoints
    @app.get("/api/subjects", response_model=List[SubjectResponse])
    async def get_subjects(db: Session = Depends(get_db_session)):
        try:
            subjects = db.query(Subject).all()
            return subjects
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    
    @app.post("/api/subjects", response_model=SubjectResponse)
    async def create_subject(subject: SubjectCreate, db: Session = Depends(get_db_session)):
        try:
            new_subject = Subject(**subject.dict())
            db.add(new_subject)
            db.commit()
            db.refresh(new_subject)
            return new_subject
        except IntegrityError:
            db.rollback()
            raise HTTPException(status_code=400, detail="Subject with this name already exists")
        except Exception as e:
            db.rollback()
            raise HTTPException(status_code=500, detail=str(e))
    



    # CSV Upload endpoint
    @app.post("/api/upload-csv")
    async def upload_csv(
        file: UploadFile = File(...),
        school_id: int = Form(...),
        db: Session = Depends(get_db_session)
    ):
        try:
            if not file.filename.endswith('.csv'):
                raise HTTPException(status_code=400, detail="File must be a CSV")
            
            # Check if school exists
            school = db.query(School).filter(School.id == school_id).first()
            if not school:
                raise HTTPException(status_code=404, detail="School not found")
            
            # Save uploaded file
            upload_path = os.path.join(app_config.UPLOAD_FOLDER, secure_filename(file.filename))
            os.makedirs(os.path.dirname(upload_path), exist_ok=True)
            
            with open(upload_path, "wb") as buffer:
                content = await file.read()
                buffer.write(content)
            
            # Process CSV
            processor = CSVProcessor()
            students = processor.process_csv_file(upload_path, school_id, db)
            
            return {
                "success": True,
                "message": f"Successfully processed {len(students)} students",
                "students_count": len(students),
                "students": [student.to_dict() for student in students[:5]]  # Return first 5
            }
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    
    # CSV Template download
    @app.get("/api/download-template")
    async def download_template():
        try:
            # Create sample CSV template
            template_data = {
                'student_number': ['STU001', 'STU002'],
                'name': ['John Doe', 'Jane Smith'],
                'class_name': ['Grade 10A', 'Grade 10B'],
                'sex': ['M', 'F'],
                'term': ['First Term', 'First Term'],
                'year_session': ['2024/2025', '2024/2025'],
                'teacher_name': ['Mr. Johnson', 'Ms. Davis'],
                'teacher_comment': ['Good performance', 'Excellent work'],
                'promotion_status': ['Promoted', 'Promoted'],
                'days_open': [180, 180],
                'days_present': [175, 178],
                'number_in_class': [30, 32],
                'subject_name_1': ['Mathematics', 'Mathematics'],
                'ca1_1': [25, 28],
                'ca2_1': [22, 30],
                'exam_1': [25, 40],
                'subject_name_2': ['English Language', 'English Language'],
                'ca1_2': [28, 26],
                'ca2_2': [30, 24],
                'exam_2': [35, 29],
                'subject_name_3': ['Physics', 'Chemistry'],
                'ca1_3': [24, 26],
                'ca2_3': [25, 28],
                'exam_3': [39, 34]
            }
            
            df = pd.DataFrame(template_data)
            
            # Save to CSV
            template_path = os.path.join(app_config.UPLOAD_FOLDER, 'student_template.csv')
            os.makedirs(os.path.dirname(template_path), exist_ok=True)
            df.to_csv(template_path, index=False)
            
            return FileResponse(
                path=template_path,
                filename='student_template.csv',
                media_type='application/octet-stream'
            )
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    
    # PDF generation endpoint
    @app.get("/api/generate-pdf/{student_id}")
    async def generate_pdf(student_id: int, db: Session = Depends(get_db_session)):
        try:
            student = db.query(Student).filter(Student.id == student_id).first()
            if not student:
                raise HTTPException(status_code=404, detail="Student not found")
            
            results = db.query(Result).filter(Result.student_id == student_id).all()
            if not results:
                raise HTTPException(status_code=404, detail="No results found for student")
            
            # Use the latest result
            result = results[-1]
            
            # Generate PDF
            pdf_buffer = io.BytesIO()
            generate_result_pdf(pdf_buffer, student, result)
            pdf_buffer.seek(0)
            
            return StreamingResponse(
                pdf_buffer,
                media_type="application/pdf",
                headers={"Content-Disposition": f"attachment; filename={student.name}_result.pdf"}
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    
    # Batch PDF generation endpoint
    @app.post("/api/generate-batch-pdf")
    async def generate_batch_pdf(student_ids: List[int], db: Session = Depends(get_db_session)):
        try:
            import zipfile
            from datetime import datetime
            
            if not student_ids:
                raise HTTPException(status_code=400, detail="No student IDs provided")
            
            # Create in-memory ZIP file
            zip_buffer = io.BytesIO()
            
            with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
                successful_pdfs = 0
                
                for student_id in student_ids:
                    try:
                        # Get student and results
                        student = db.query(Student).filter(Student.id == student_id).first()
                        if not student:
                            continue
                        
                        results = db.query(Result).filter(Result.student_id == student_id).all()
                        if not results:
                            continue
                        
                        # Use the latest result
                        result = results[-1]
                        
                        # Generate PDF for this student
                        pdf_buffer = io.BytesIO()
                        generate_result_pdf(pdf_buffer, student, result)
                        pdf_buffer.seek(0)
                        
                        # Add PDF to ZIP with a clean filename
                        clean_name = "".join(c for c in student.name if c.isalnum() or c in (' ', '-', '_')).rstrip()
                        filename = f"{clean_name}_{student.student_number}_result.pdf"
                        zip_file.writestr(filename, pdf_buffer.getvalue())
                        successful_pdfs += 1
                        
                    except Exception as e:
                        print(f"Error generating PDF for student {student_id}: {e}")
                        continue
            
            if successful_pdfs == 0:
                raise HTTPException(status_code=404, detail="No PDFs could be generated")
            
            zip_buffer.seek(0)
            
            # Generate timestamp for filename
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            zip_filename = f"student_results_{timestamp}.zip"
            
            return StreamingResponse(
                io.BytesIO(zip_buffer.getvalue()),
                media_type="application/zip",
                headers={"Content-Disposition": f"attachment; filename={zip_filename}"}
            )
            
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    
    # Initialize default data
    @app.on_event("startup")
    async def startup_event():
        """Initialize database with default data on startup"""
        # Create directories for images
        os.makedirs("logos", exist_ok=True)
        os.makedirs("passports", exist_ok=True)
        
        db = next(get_db_session())
        try:
            init_database_data(db)
        finally:
            db.close()
    
    return app

def generate_result_pdf(buffer, student, result):
    """Generate PDF result for a student with custom formatting"""
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, leftMargin=0.5*inch, rightMargin=0.5*inch)
    styles = getSampleStyleSheet()
    story = []
    
    # Header section with logo, school info, and passport
    header_data = []
    header_row = []
    
    # Left column: Logo
    logo_path = find_logo_image()
    if logo_path and os.path.exists(logo_path):
        try:
            logo_img = Image(logo_path)
            logo_img.drawHeight = 0.8*inch
            logo_img.drawWidth = 0.8*inch
            header_row.append(logo_img)
            print(f"Logo loaded successfully from: {logo_path}")
        except Exception as e:
            print(f"Error loading logo: {e}")
            # Create placeholder box for logo
            placeholder = create_placeholder_box(0.8*inch, 0.8*inch, "LOGO")
            header_row.append(placeholder)
    else:
        print(f"Logo not found. Checked path: {logo_path}")
        # Create placeholder box for logo
        placeholder = create_placeholder_box(0.8*inch, 0.8*inch, "LOGO")
        header_row.append(placeholder)
    
    # Center column: School information
    school_name_style = ParagraphStyle(
        'SchoolName',
        parent=styles['Heading1'],
        fontSize=16,
        fontName='Helvetica-Bold',
        alignment=1,  # Center alignment
        spaceAfter=3
    )
    
    contact_style = ParagraphStyle(
        'Contact',
        parent=styles['Normal'],
        fontSize=9,
        alignment=1,  # Center alignment
        spaceAfter=2
    )
    
    # Build school info with proper font styling
    school_name = student.school.name if student.school else "SCHOOL NAME"
    school_info = f'<font name="Helvetica-Bold" size="16">{school_name.upper()}</font><br/><br/>'
    
    if student.school:
        if student.school.address:
            school_info += f'<font name="Helvetica" size="9">{student.school.address}</font><br/>'
        
        contact_line = []
        if student.school.email:
            contact_line.append(f"Email: {student.school.email}")
        if student.school.phone:
            contact_line.append(f"Phone: {student.school.phone}")
        
        if contact_line:
            school_info += f'<font name="Helvetica" size="9">{" | ".join(contact_line)}</font>'
    
    header_row.append(Paragraph(school_info, contact_style))
    
    # Right column: Student passport
    passport_path = find_passport_image(student)
    if passport_path and os.path.exists(passport_path):
        try:
            passport_img = Image(passport_path)
            passport_img.drawHeight = 0.8*inch
            passport_img.drawWidth = 0.6*inch
            header_row.append(passport_img)
            print(f"Passport loaded successfully from: {passport_path} for student {student.student_number}")
        except Exception as e:
            print(f"Error loading passport for student {student.student_number}: {e}")
            # Create placeholder box for passport
            placeholder = create_placeholder_box(0.6*inch, 0.8*inch, "PHOTO")
            header_row.append(placeholder)
    else:
        print(f"Passport not found for student {student.student_number}. Checked path: {passport_path}")
        # Create placeholder box for passport
        placeholder = create_placeholder_box(0.6*inch, 0.8*inch, "PHOTO")
        header_row.append(placeholder)
    
    header_data.append(header_row)
    
    # Create header table with adjusted column widths for smaller images
    header_table = Table(header_data, colWidths=[1.2*inch, 4.6*inch, 1.2*inch])
    header_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    
    story.append(header_table)
    story.append(Spacer(1, 20))
    
    # Title: STUDENT'S TERMINAL REPORT
    title_style = ParagraphStyle(
        'Title',
        parent=styles['Heading1'],
        fontSize=14,
        fontName='Helvetica-Bold',
        alignment=1,  # Center alignment
        spaceAfter=10
    )
    story.append(Paragraph("STUDENT'S TERMINAL REPORT", title_style))
    
    # Student Name (first letters uppercase)
    student_name_style = ParagraphStyle(
        'StudentName',
        parent=styles['Heading2'],
        fontSize=12,
        fontName='Helvetica-Bold',
        alignment=1,  # Center alignment
        spaceAfter=20
    )
    # formatted_name = student.name.title() if student.name else "STUDENT NAME"
    # story.append(Paragraph(formatted_name, student_name_style))

    student_text = f"NAME: {(student.name.title() or 'STUDENT NAME')}"
    story.append(Paragraph(student_text, student_name_style))

    
    # Three columns layout as specified - using Paragraph objects for HTML formatting
    cell_style = ParagraphStyle(
        'CellStyle',
        parent=styles['Normal'],
        fontSize=10,
        fontName='Helvetica',
        alignment=0,  # Left alignment
        spaceAfter=0,
        spaceBefore=0,
        leading=10
    )
    
    column_data = [
        [
            # Column 1: Teacher name, Session, Number in class
            Paragraph(
                f"<b>Teacher Name:</b> {result.teacher_name or 'Not specified'}<br/><br/>"
                f"<b>Session:</b> {result.year_session or 'Not specified'}<br/><br/>"
                f"<b>Number in Class:</b> {result.number_in_class or 'Not specified'}",
                cell_style
            ),
            
            # Column 2: Term, Sex, Attendance  
            Paragraph(
                f"<b>Term:</b> {result.term or 'Not specified'}<br/><br/>"
                f"<b>Sex:</b> {student.sex or 'Not specified'}<br/><br/>"
                f"<b>Attendance:</b> {result.days_present or 0}/{result.days_open or 0}",
                cell_style
            ),
            
            # Column 3: Class, Student Number, Promotion Status
            Paragraph(
                f"<b>Class:</b> {student.class_name or 'Not specified'}<br/><br/>"
                f"<b>Student Number:</b> {student.student_number}<br/><br/>"
                f"<b>Promotion Status:</b> {result.promotion_status or 'To be determined'}",
                cell_style
            )
        ]
    ]
    
    info_table = Table(column_data, colWidths=[2.6*inch, 2.6*inch, 2.6*inch])
    info_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    
    story.append(info_table)
    story.append(Spacer(1, 25))
    
    # Subjects and Scores Table
    if result.scores:
        subjects_data = [["SUBJECT", "CA1 (30)", "CA2 (30)", "EXAM (40)", "TOTAL (100)", "GRADE", "REMARKS"]]
        
        for score in result.scores:
            # Calculate individual scores properly
            ca1_score = float(score.ca1) if score.ca1 else 0
            ca2_score = float(score.ca2) if score.ca2 else 0
            exam_score = float(score.exam) if score.exam else 0
            
            # Use calculated total or stored total, whichever is available
            if score.total:
                total_score = float(score.total)
            else:
                total_score = ca1_score + ca2_score + exam_score
            
            # Use average score for remarks calculation (stored in database or calculate from total)
            if score.average:
                average_score = float(score.average)
            else:
                average_score = total_score  # If no separate average, use total
            
            # Calculate remarks based on average score (out of 100)
            if total_score >= 80:
                remarks = "Excellent"
            elif total_score >= 70:
                remarks = "Very Good"
            elif total_score >= 60:
                remarks = "Good"  
            elif total_score >= 50:
                remarks = "Fair"
            elif total_score >= 40:
                remarks = "Poor"
            else:
                remarks = "Very Poor"
                
            # Calculate grade based on current total score to ensure accuracy
            current_grade = get_grade_from_score(total_score)
            
            subjects_data.append([
                (score.subject.name if score.subject else "N/A").upper(),
                str(int(ca1_score)),
                str(int(ca2_score)),
                str(int(exam_score)),
                str(int(total_score)),
                current_grade,
                remarks
            ])
        
        scores_table = Table(subjects_data, colWidths=[2.2*inch, 0.8*inch, 0.8*inch, 0.8*inch, 0.9*inch, 0.7*inch, 1.2*inch])
        scores_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.lightgrey),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.black),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            ('BACKGROUND', (0, 1), (-1, -1), colors.white),
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
            ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),  # Subject names bold
        ]))
        
        story.append(scores_table)
        story.append(Spacer(1, 20))
    
    # Teacher's Comment section (if available)
    if result.teacher_comment and result.teacher_comment.strip():
        comment_style = ParagraphStyle(
            'Comment',
            parent=styles['Normal'],
            fontSize=11,
            fontName='Helvetica',
            alignment=0,  # Left alignment
            spaceAfter=20,
            leftIndent=20,
            rightIndent=20
        )
        
        story.append(Paragraph("<b>Teacher's Comment:</b>", comment_style))
        story.append(Paragraph(result.teacher_comment, comment_style))
    
    # Build PDF
    doc.build(story)

# Create FastAPI app
app = create_app()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)