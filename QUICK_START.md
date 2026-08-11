# COMP3111 Library Management System - Quick Start Guide

## Prerequisites

- Node.js ^20.19.0 or >=22.12.0 and npm (for frontend)
- Java 17+ and Maven 3.6+ (for backend)
- PostgreSQL 14+ (for development and production)

## Frontend Setup & Running

### Installation

```bash
cd frontend
npm install
```

### Running the Development Server

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173` (or the port shown in your terminal).

### Available Routes

- **Landing Page**: `http://localhost:5173/`
- **Student Portal**: `http://localhost:5173/student`
- **Author Portal**: `http://localhost:5173/author`
- **Librarian Portal**: `http://localhost:5173/librarian`

## Backend Setup & Running

### Installation

```bash
cd backend
mvn clean install
```

### Running the Application

```bash
mvn spring-boot:run
```

Or package and run:

```bash
mvn clean package
java -jar target/library-management-1.0.0.jar
```

The backend API will be available at `http://localhost:8080/api`

## Database Setup

### PostgreSQL Setup

1. Create a PostgreSQL database:
```sql
CREATE DATABASE library_db;
```

2. Make sure you have a PostgreSQL role that matches your local username, or create one:

**macOS/Linux:**
```bash
createuser --createdb "$USER"
```

**Windows (Command Prompt):**
```cmd
createuser --createdb %USERNAME%
```

Or, using `psql` on any platform:
```sql
CREATE ROLE your_os_username WITH LOGIN CREATEDB;
```

3. Create `backend/.env`:
```dotenv
DB_URL=jdbc:postgresql://localhost:5432/library_db
DB_USERNAME=your_db_user
DB_PASSWORD=your_db_password
```

Important: `backend/.env` is parsed as plain properties, so shell variables like `$USER` (macOS/Linux) or `%USERNAME%` (Windows) are not expanded there. If you want to use the fallback from `application.yml` (which reads your OS account name via the JVM `user.name` system property), leave `DB_USERNAME` out entirely; otherwise, use your actual PostgreSQL role name.

4. Run database initialization scripts:
```bash
psql -U your_db_user -d library_db -f database/init/schema.sql
```

## Testing the Application

### Student Portal Testing

1. Navigate to `http://localhost:5173/student`
2. **Register**: Click register and create an account with:
   - Username: `student1`
   - Email: `student@example.com`
   - Full Name: `John Student`
   - Password: `SecurePass123!` (meets strong password requirements)
   - User Type: Student

3. **Login**: Use the credentials above to login

4. **Browse Books**: View available books on the main screen
   - Use search to filter by title, author, or genre
   - Click "Preview" to see full book details
   - Check availability status (color-coded badges)

5. **Borrow Books**: 
   - Click "Borrow" on an available book
   - Review the borrow details
   - Confirm in the confirmation dialog
   - Check your borrow count (max 5 books)

### Author Portal Testing

1. Navigate to `http://localhost:5173/author`
2. **Register**: Create an author account
   - Username: `author1`
   - Email: `author@example.com`
   - Full Name: `Jane Author`
   - Password: `SecurePass123!`
   - Bio: (optional) `I love writing books`

3. **Publish Book**: Fill out the book publishing form with:
   - Title: `My First Book`
   - Genre: Select one or more genres
   - Description: `A fascinating story about...`
   - Upload a book file (PDF, TXT, or DOCX)

4. Submit for approval

### Librarian Portal Testing

1. Navigate to `http://localhost:5173/librarian`
2. **Register**: Create a librarian account
   - Username: `librarian1`
   - Email: `librarian@example.com`
   - Full Name: `Bob Librarian`
   - Password: `SecurePass123!`
   - Employee ID: (optional) `LIB001`

3. **Approve Books**: 
   - View pending book submissions
   - Click "Approve" or "Reject" on books
   - Confirm the action in the dialog
   - Approved books will appear in the student portal

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Books
- `GET /api/books` - Get all approved books
- `GET /api/books/{id}` - Get book by ID
- `POST /api/books/submit` - Submit book for approval (Author)
- `GET /api/books/pending` - Get pending book submissions (Librarian)
- `POST /api/books/approve` - Approve/reject book submission (Librarian)

### Borrowing
- `POST /api/borrow` - Borrow a book
- `POST /api/return/{recordId}` - Return a borrowed book
- `GET /api/borrowing-records` - Get all borrowing records
- `GET /api/borrowing-records/user/{userId}` - Get user's borrow history

## Password Requirements

All passwords must meet the following criteria:
- Minimum 8 characters
- At least one uppercase letter (A-Z)
- At least one lowercase letter (a-z)
- At least one digit (0-9)
- At least one special character (!@#$%^&*)

Example: `SecurePass123!`

## Common Issues & Solutions

### Issue: Frontend can't connect to backend
**Solution**: Ensure backend is running on port 8080 and the API client is configured correctly in `frontend/src/services/api.js`

### Issue: `role "postgres" does not exist`
**Solution**: Set `DB_USERNAME` in `backend/.env` to a real PostgreSQL role, or remove `DB_USERNAME` and let the app fall back to your OS account name (via the JVM `user.name` system property).

### Issue: `role "$USER" does not exist` or `role "%USERNAME%" does not exist`
**Solution**: Replace the variable with your actual PostgreSQL role name; `backend/.env` does not expand shell variables.

### Issue: "Username already exists" error
**Solution**: Use a unique username. Each username must be unique across all user types (Student, Author, Librarian)

### Issue: Book doesn't appear in Available Books
**Solution**: The book must be approved by a Librarian first. Approved books have status "APPROVED" in the database.

### Issue: Can't borrow more books
**Solution**: Users are limited to 5 active borrowings. Return a book to free up a slot.

## Performance Notes

- The application uses JWT tokens for stateless authentication
- Books are filtered to show only "APPROVED" status
- Borrow count is calculated in real-time from the database
- Password strength validation happens client-side and server-side

## Security Features

- Passwords are hashed using BCrypt
- JWT tokens expire after 24 hours (configurable)
- CORS is enabled for development
- SQL injection is prevented through parameterized queries
- Username uniqueness is enforced across all user types

## Documentation

For more detailed information, see:
- `/docs/TASK_1_STUDENT_PORTAL_IMPLEMENTATION.md` - Student Portal implementation details
- `/docs/API.md` - Complete API documentation
- `/docs/database-schema.md` - Database schema details

## Support

For issues or questions, refer to the project documentation or check the component README files in each portal directory.

