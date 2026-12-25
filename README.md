# Wangkaphor School

A full-stack school website for public information and administration.

## Features

- Responsive public website for activities, announcements, and competitions
- Public competition applications
- Student registration and role-based authentication
- Administrator and teacher dashboards
- Activity, announcement, competition, registration, and user management
- SQLite persistent database
- File upload endpoint
- Live analytics counters
- Canva-style visual website editor with automatic saving

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@wangkaphor.ac.th` | `admin123` |
| Teacher | `teacher@wangkaphor.ac.th` | `teacher123` |
| Student | `student@wangkaphor.ac.th` | `student123` |

The SQLite database is created at `data/school.db` and uploaded files are stored in `uploads/`.

## Tests

```bash
npm test
```
