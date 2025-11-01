"""
Database setup script for PostgreSQL
"""
import os
import sys
import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT

def create_database_if_not_exists():
    """Create PostgreSQL databases if they don't exist"""
    databases = [
        'result_generator_db'
    ]
    
    # Connection parameters
    connection_params = {
        'host': 'localhost',
        'user': 'postgres',
        'password': 'password',
        'port': 5432
    }
    
    try:
        # Connect to PostgreSQL server (without specifying database)
        conn = psycopg2.connect(**connection_params)
        conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
        cursor = conn.cursor()
        
        # Check and create databases
        for db_name in databases:
            cursor.execute("SELECT 1 FROM pg_catalog.pg_database WHERE datname = %s", (db_name,))
            exists = cursor.fetchone()
            
            if not exists:
                cursor.execute(f'CREATE DATABASE "{db_name}"')
                print(f"Created database: {db_name}")
            else:
                print(f"Database already exists: {db_name}")
        
        cursor.close()
        conn.close()
        print("Database setup completed successfully!")
        return True
        
    except psycopg2.Error as e:
        print(f"Error setting up databases: {e}")
        print("Please ensure PostgreSQL is running and the connection parameters are correct.")
        print("Default connection: host=localhost, user=postgres, password=password, port=5432")
        return False
    except Exception as e:
        print(f"Unexpected error: {e}")
        return False

def test_database_connection():
    """Test connection to the development database"""
    try:
        conn = psycopg2.connect(
            host='localhost',
            user='postgres',
            password='password',
            port=5432,
            database='result_generator_db'
        )
        cursor = conn.cursor()
        cursor.execute("SELECT version();")
        version = cursor.fetchone()
        print(f"Connected to PostgreSQL: {version[0]}")
        cursor.close()
        conn.close()
        return True
    except psycopg2.Error as e:
        print(f"Database connection test failed: {e}")
        return False

if __name__ == "__main__":
    print("Setting up PostgreSQL databases for Result Generator...")
    
    if create_database_if_not_exists():
        print("\nTesting database connection...")
        if test_database_connection():
            print("\n✅ Database setup completed successfully!")
            print("You can now run the FastAPI application.")
        else:
            print("\n❌ Database connection test failed.")
            print("Please check your PostgreSQL configuration.")
    else:
        print("\n❌ Database setup failed.")
        print("Please ensure PostgreSQL is installed and running.")
        print("Update the connection parameters in this script if needed.")