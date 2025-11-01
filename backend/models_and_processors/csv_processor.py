"""
CSV Processor for FastAPI with SQLAlchemy and PostgreSQL
"""
import pandas as pd
import os
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from utils import secure_filename
from sqlalchemy.orm import Session
from .models import School, Student, Subject, Result, Score

class CSVProcessor:
    """Class to handle CSV file processing and database operations"""
    
    ALLOWED_EXTENSIONS = {'csv'}
    
    def __init__(self, upload_folder='uploads'):
        self.upload_folder = upload_folder
        os.makedirs(upload_folder, exist_ok=True)
    
    def allowed_file(self, filename):
        """Check if file extension is allowed"""
        return '.' in filename and \
               filename.rsplit('.', 1)[1].lower() in self.ALLOWED_EXTENSIONS
    
    def validate_csv_structure(self, df):
        """Validate CSV file structure and required columns"""
        required_columns = [
            'student_number', 'name', 'class_name', 'term', 'year_session'
        ]
        
        # Check for required columns
        missing_columns = [col for col in required_columns if col not in df.columns]
        if missing_columns:
            return False, f"Missing required columns: {', '.join(missing_columns)}"
        
        # Check for subject columns (should have at least one set of subject_name_X, ca1_X, ca2_X, exam_X)
        subject_columns = [col for col in df.columns if col.startswith(('subject_name_', 'ca1_', 'ca2_', 'exam_'))]
        if not subject_columns:
            return False, "No subject score columns found. Expected columns like 'subject_name_1', 'ca1_1', 'ca2_1', 'exam_1'"
        
        return True, "CSV structure is valid"
    
    def extract_subject_data(self, row):
        """Extract subject data from a row"""
        subjects = []
        i = 1
        
        while f'subject_name_{i}' in row.index:
            subject_name = row.get(f'subject_name_{i}')
            if pd.notna(subject_name) and str(subject_name).strip():
                subject_data = {
                    'name': str(subject_name).strip(),
                    'ca1': float(row.get(f'ca1_{i}', 0) or 0),
                    'ca2': float(row.get(f'ca2_{i}', 0) or 0),
                    'exam': float(row.get(f'exam_{i}', 0) or 0)
                }
                subjects.append(subject_data)
            i += 1
        
        return subjects
    
    def process_csv_file(self, file_path, school_id, db: Session):
        """Process uploaded CSV file and save to database"""
        try:
            # Read CSV
            df = pd.read_csv(file_path)
            
            # Validate structure
            is_valid, message = self.validate_csv_structure(df)
            if not is_valid:
                raise ValueError(message)
            
            # Get school
            school = db.query(School).filter(School.id == school_id).first()
            if not school:
                raise ValueError(f"School with ID {school_id} not found")
            
            processed_students = []
            errors = []
            
            for index, row in df.iterrows():
                try:
                    # Create or get student
                    student_number = str(row['student_number']).strip()
                    student = db.query(Student).filter(Student.student_number == student_number).first()
                    
                    if not student:
                        student = Student(
                            student_number=student_number,
                            name=str(row['name']).strip(),
                            sex=str(row.get('sex', '')).strip() if pd.notna(row.get('sex')) else None,
                            class_name=str(row.get('class_name', '')).strip() if pd.notna(row.get('class_name')) else None,
                            school_id=school.id
                        )
                        db.add(student)
                        db.flush()  # Get student ID
                    else:
                        # Update student info
                        student.name = str(row['name']).strip()
                        if pd.notna(row.get('sex')):
                            student.sex = str(row.get('sex', '')).strip()
                        if pd.notna(row.get('class_name')):
                            student.class_name = str(row.get('class_name', '')).strip()
                    
                    # Check if result already exists for this term and year
                    term = str(row.get('term', '')).strip()
                    year_session = str(row.get('year_session', '')).strip()
                    
                    existing_result = db.query(Result).filter(
                        Result.student_id == student.id,
                        Result.term == term,
                        Result.year_session == year_session
                    ).first()
                    
                    if existing_result:
                        # Update existing result
                        result = existing_result
                        if pd.notna(row.get('teacher_name')):
                            result.teacher_name = str(row.get('teacher_name', '')).strip()
                        if pd.notna(row.get('teacher_comment')):
                            result.teacher_comment = str(row.get('teacher_comment', '')).strip()
                        if pd.notna(row.get('promotion_status')):
                            result.promotion_status = str(row.get('promotion_status', '')).strip()
                        if pd.notna(row.get('days_open')):
                            result.days_open = int(row.get('days_open', 0) or 0)
                        if pd.notna(row.get('days_present')):
                            result.days_present = int(row.get('days_present', 0) or 0)
                        if pd.notna(row.get('number_in_class')):
                            result.number_in_class = int(row.get('number_in_class', 0) or 0)
                        
                        # Clear existing scores for this result
                        db.query(Score).filter(Score.result_id == result.id).delete()
                    else:
                        # Create new result record
                        result = Result(
                            student_id=student.id,
                            term=term,
                            year_session=year_session,
                            teacher_name=str(row.get('teacher_name', '')).strip() if pd.notna(row.get('teacher_name')) else None,
                            teacher_comment=str(row.get('teacher_comment', '')).strip() if pd.notna(row.get('teacher_comment')) else None,
                            promotion_status=str(row.get('promotion_status', '')).strip() if pd.notna(row.get('promotion_status')) else None,
                            days_open=int(row.get('days_open', 0) or 0) if pd.notna(row.get('days_open')) else None,
                            days_present=int(row.get('days_present', 0) or 0) if pd.notna(row.get('days_present')) else None,
                            number_in_class=int(row.get('number_in_class', 0) or 0) if pd.notna(row.get('number_in_class')) else None
                        )
                        db.add(result)
                        db.flush()  # Get result ID
                    
                    # Process subjects and scores
                    subjects_data = self.extract_subject_data(row)
                    for subject_data in subjects_data:
                        # Create or get subject
                        subject = db.query(Subject).filter(Subject.name == subject_data['name']).first()
                        if not subject:
                            subject = Subject(name=subject_data['name'])
                            db.add(subject)
                            db.flush()
                        
                        # Create score record
                        score = Score(
                            result_id=result.id,
                            subject_id=subject.id,
                            ca1=subject_data['ca1'],
                            ca2=subject_data['ca2'],
                            exam=subject_data['exam']
                        )
                        score.calculate_totals()
                        db.add(score)
                    
                    processed_students.append(student)
                    
                except Exception as e:
                    errors.append(f"Row {index + 1}: {str(e)}")
            
            if errors:
                raise ValueError(f"Errors occurred: {'; '.join(errors[:5])}")  # Show first 5 errors
            
            db.commit()
            return processed_students
                
        except Exception as e:
            db.rollback()
            raise Exception(f"Error processing CSV: {str(e)}")
    
    def get_csv_template(self):
        """Generate a sample CSV template for download"""
        template_data = {
            'student_number': ['STU001', 'STU002'],
            'name': ['John Doe', 'Jane Smith'],
            'sex': ['M', 'F'],
            'class_name': ['Grade 10A', 'Grade 10B'],
            'term': ['First Term', 'First Term'],
            'year_session': ['2024/2025', '2024/2025'],
            'teacher_name': ['Mr. Johnson', 'Ms. Davis'],
            'teacher_comment': ['Good performance', 'Excellent student'],
            'promotion_status': ['Promoted', 'Promoted'],
            'days_open': [90, 90],
            'days_present': [88, 90],
            'number_in_class': [30, 32],
            'subject_name_1': ['Mathematics', 'Mathematics'],
            'ca1_1': [25, 28],
            'ca2_1': [22, 30],
            'exam_1': [65, 70],
            'subject_name_2': ['English Language', 'English Language'],
            'ca1_2': [28, 25],
            'ca2_2': [26, 27],
            'exam_2': [68, 72],
            'subject_name_3': ['Physics', 'Chemistry'],
            'ca1_3': [24, 26],
            'ca2_3': [25, 28],
            'exam_3': [60, 65]
        }
        
        df = pd.DataFrame(template_data)
        return df