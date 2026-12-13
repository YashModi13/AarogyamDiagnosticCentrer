# Aarogyam Diagnostic Centre – Full-Stack Website

- **frontend/** Angular 19 unified app: Public Website (`/`) + protected Staff & Admin Console (`/staff/`, code in `frontend/src/app/staff/`)
- **backend/** Java 21, Spring Boot 3.4, Spring Data JPA, **Liquibase**
- **Database** PostgreSQL (`aarogyam`) organized into 4 schemas (`cms`, `catalog`, `orders`, `admin`)

## Run
1. Quick Launch (Windows): run `start.bat` (stops via `stop.bat`).
2. Or manually:
   - Backend (`backend/`): `mvn spring-boot:run`
   - Unified Frontend (`frontend/`): `npm install` then `npm start`
   - Public Website: http://localhost:4200
   - Staff / Admin Portal (requires login): http://localhost:4200/staff/ (`admin@aarogyamdiagnostics.in` / `Admin@123`)

## Key APIs
- `GET /api/site/bootstrap` · `GET /api/site/home` · `GET /api/site/partners`
- `GET /api/packages` · `GET /api/tests` · `GET /api/offers` · `GET /api/offers/validate`
- `GET /api/pincode/{pincode}` · `POST /api/bookings` · `GET /api/bookings/track`
- `POST /api/prescriptions` · `POST /api/inquiries`
