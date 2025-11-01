"""
Utility functions for FastAPI
"""
import re
import os
from pathlib import Path

def secure_filename(filename):
    """
    Secure a filename by removing potentially dangerous characters.
    Alternative to werkzeug's secure_filename for Flask-free environment.
    """
    # Remove or replace potentially dangerous characters
    filename = str(filename).strip().replace(' ', '_')
    filename = re.sub(r'[^a-zA-Z0-9._-]', '', filename)
    
    # Ensure we have a filename
    if not filename:
        filename = 'unnamed_file'
    
    # Limit length
    if len(filename) > 255:
        name, ext = os.path.splitext(filename)
        filename = name[:255-len(ext)] + ext
    
    return filename

def ensure_directory_exists(directory_path):
    """Ensure a directory exists, creating it if necessary"""
    Path(directory_path).mkdir(parents=True, exist_ok=True)
    return directory_path