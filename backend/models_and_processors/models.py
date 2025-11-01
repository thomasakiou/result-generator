"""
SQLAlchemy models for FastAPI with PostgreSQL
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Numeric, UniqueConstraint
from sqlalchemy.orm import relationship, Session
from datetime import datetime
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from database import Base

class School(Base):
    """Model for school information"""
    __tablename__ = 'schools'
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    address = Column(Text)
    email = Column(String(120))
    phone = Column(String(50))
    logo_path = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationship
    students = relationship('Student', back_populates='school', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'address': self.address,
            'email': self.email,
            'phone': self.phone,
            'logo_path': self.logo_path,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

class Student(Base):
    """Model for student information"""
    __tablename__ = 'students'
    
    id = Column(Integer, primary_key=True, index=True)
    student_number = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    sex = Column(String(10))
    class_name = Column(String(50))
    passport_path = Column(String(255))
    school_id = Column(Integer, ForeignKey('schools.id'), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    school = relationship('School', back_populates='students')
    results = relationship('Result', back_populates='student', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'student_number': self.student_number,
            'name': self.name,
            'sex': self.sex,
            'class_name': self.class_name,
            'passport_path': self.passport_path,
            'school_id': self.school_id,
            'school_name': self.school.name if self.school else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

class Subject(Base):
    """Model for subjects"""
    __tablename__ = 'subjects'
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    code = Column(String(20))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationship
    scores = relationship('Score', back_populates='subject', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'code': self.code,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

class Result(Base):
    """Model for student results/report cards"""
    __tablename__ = 'results'
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey('students.id'), nullable=False)
    term = Column(String(20), nullable=False)
    year_session = Column(String(20), nullable=False)
    teacher_name = Column(String(200))
    teacher_comment = Column(Text)
    promotion_status = Column(String(50))
    days_open = Column(Integer)
    days_present = Column(Integer)
    number_in_class = Column(Integer)
    signature_path = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    student = relationship('Student', back_populates='results')
    scores = relationship('Score', back_populates='result', cascade='all, delete-orphan')
    
    # Unique constraint for student, term, year combination
    __table_args__ = (UniqueConstraint('student_id', 'term', 'year_session', name='_student_term_year_uc'),)
    
    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student_id,
            'student_name': self.student.name if self.student else None,
            'student_number': self.student.student_number if self.student else None,
            'term': self.term,
            'year_session': self.year_session,
            'teacher_name': self.teacher_name,
            'teacher_comment': self.teacher_comment,
            'promotion_status': self.promotion_status,
            'days_open': self.days_open,
            'days_present': self.days_present,
            'number_in_class': self.number_in_class,
            'signature_path': self.signature_path,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'scores': [score.to_dict() for score in self.scores]
        }

class Score(Base):
    """Model for individual subject scores"""
    __tablename__ = 'scores'
    
    id = Column(Integer, primary_key=True, index=True)
    result_id = Column(Integer, ForeignKey('results.id'), nullable=False)
    subject_id = Column(Integer, ForeignKey('subjects.id'), nullable=False)
    ca1 = Column(Numeric(5,2), default=0)
    ca2 = Column(Numeric(5,2), default=0)
    exam = Column(Numeric(5,2), default=0)
    total = Column(Numeric(5,2), default=0)
    average = Column(Numeric(5,2), default=0)
    grade = Column(String(2))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    result = relationship('Result', back_populates='scores')
    subject = relationship('Subject', back_populates='scores')
    
    # Unique constraint for result and subject combination
    __table_args__ = (UniqueConstraint('result_id', 'subject_id', name='_result_subject_uc'),)
    
    def calculate_totals(self):
        """Calculate total, average and grade"""
        self.total = float((self.ca1 or 0) + (self.ca2 or 0) + (self.exam or 0))
        self.average = self.total / 3 if self.total > 0 else 0
        self.grade = self.get_grade(self.average)
    
    def get_grade(self, score):
        """Get grade based on score"""
        if score >= 75:
            return "A"
        elif score >= 65:
            return "B"
        elif score >= 50:
            return "C"
        elif score >= 40:
            return "D"
        else:
            return "F"
    
    def to_dict(self):
        return {
            'id': self.id,
            'result_id': self.result_id,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'ca1': float(self.ca1) if self.ca1 else 0,
            'ca2': float(self.ca2) if self.ca2 else 0,
            'exam': float(self.exam) if self.exam else 0,
            'total': float(self.total) if self.total else 0,
            'average': float(self.average) if self.average else 0,
            'grade': self.grade,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

def init_database_data(db: Session):
    """Initialize database with default data"""
    # Create default school if none exists
    existing_school = db.query(School).first()
    if not existing_school:
        default_school = School(
            name="Sample High School",
            address="123 Education Street, City, State",
            email="info@samplehighschool.edu",
            phone="+1234567890"
        )
        db.add(default_school)
        
        # Add some sample subjects
        subjects = [
            Subject(name="Mathematics", code="MATH"),
            Subject(name="English Language", code="ENG"),
            Subject(name="Physics", code="PHY"),
            Subject(name="Chemistry", code="CHEM"),
            Subject(name="Biology", code="BIO"),
            Subject(name="History", code="HIST"),
            Subject(name="Geography", code="GEO")
        ]
        
        for subject in subjects:
            db.add(subject)
        
        db.commit()
        print("Database initialized with default data")