# URL Shortener - A501132622001

Simple URL shortener with analytics. Made with Express.js backend and Next.js frontend.

## Project Structure

```
A501132622001-090925/
├── logging-middleware/    # Custom logging
├── backend/              # API server
├── frontend/            # React app
└── README.md
```

## Setup Instructions

### 1. Install Dependencies

```bash
# Logging middleware
cd logging-middleware
npm install
npm run build
cd ..

# Backend
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
cd ..

# Frontend
cd frontend
npm install
cd ..
```

### 2. Start the App

Open two terminals:

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npx next dev
```

## Usage

- Backend: http://localhost:4000
- Frontend: http://localhost:3000

### Test API

```bash
# Create short URL
curl -X POST http://localhost:4000/shorturls \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "shortcode": "test"}'

# Get stats
curl http://localhost:4000/shorturls/test

# Test redirect
curl -I http://localhost:4000/test
```

## Features

- Create short URLs with custom codes
- Set expiry time
- Click tracking and analytics
- Responsive web interface
- Custom logging middleware

## Tech Used

- Backend: Express.js, Prisma, SQLite
- Frontend: Next.js, Material-UI
- Language: TypeScript

## Assignment Requirements

✓ Three folders structure  
✓ Custom logging middleware  
✓ REST API with database  
✓ React frontend with validation  
✓ Material-UI styling  
✓ TypeScript implementation  

## Troubleshooting

**Frontend not loading:**
```bash
pkill -f "next dev"
cd frontend
npx next dev
```

**Backend database issues:**
```bash
cd backend
rm prisma/dev.db
npx prisma migrate dev --name init
```

**Port conflicts:**
```bash
sudo lsof -ti:3000 | xargs kill -9
sudo lsof -ti:4000 | xargs kill -9
```

---

Roll No: A501132622001  
Name: Ramachokkalingam S A  
Email: ramachokkalingam.a@amity.edu
