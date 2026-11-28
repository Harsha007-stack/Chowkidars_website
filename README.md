# 🛡️ Chowkidars – GuardTrack AI System

### Smart Security Workforce Management, QR-Based Attendance & Payroll Automation

<p align="center">
  <a href="https://chowkidars-website.vercel.app">
    <img src="https://img.shields.io/badge/Live%20Website-Visit%20Now-success?style=for-the-badge&logo=vercel" />
  </a>
  <a href="https://github.com/Harsha007-stack/Chowkidars_website">
    <img src="https://img.shields.io/badge/GitHub-Repository-black?style=for-the-badge&logo=github" />
  </a>
</p>

## 🌐 Live Application

**Website:** https://chowkidars-website.vercel.app

**GitHub Repository:** https://github.com/Harsha007-stack/Chowkidars_website

---

## 📌 About the Project

**Chowkidars – GuardTrack AI System** is a web-based Security Agency Management Platform developed to digitize and automate the daily operations of security agencies.

The platform provides a centralized system for managing security personnel, monitoring attendance, handling payroll, generating salary slips, managing security sites, and tracking operational activities.

Traditional security agencies often depend on paper registers, spreadsheets, and manual calculations for workforce management. This platform aims to replace those processes with a modern, centralized, and accessible digital solution.

The system is designed around real-world security agency workflows, with an emphasis on simplifying administrative tasks, improving transparency, and reducing manual work.

## ✨ Key Features

### 1. 👨‍💼 Admin Dashboard
- Centralized administrative dashboard.
- Overview of security workforce operations.
- Guard and employee management.
- Site management.
- Access to attendance and payroll information.
- Operational monitoring.

### 2. 👮 Security Guard Management
- Maintain security guard records.
- Manage employee details and identification information.
- Track guard assignments.
- Manage employee designations.
- Organize security personnel across different sites.

### 3. 📲 QR-Based Attendance Management
- QR code-based attendance system.
- Security guards scan QR codes to record attendance at assigned sites.
- Digital attendance records.
- Site-wise attendance monitoring.
- Simplified attendance verification.

### 4. 💰 Salary & Payroll Management
- Automated salary calculations based on attendance and configured salary rules.
- Monthly salary management.
- Advance salary tracking.
- Attendance-based salary deductions.
- Overtime tracking.
- Individual guard salary slips.
- Downloadable monthly salary statements.

### 5. 📄 PDF Reports & Documentation
- Individual employee salary slips.
- Monthly salary statements for all guards.
- Site-wise invoice statements.
- Downloadable payroll reports.
- Structured financial documentation.

### 6. 🏢 Security Site Management
- Create and manage security sites.
- Maintain site information.
- Manage guard assignments.
- Monitor site-wise attendance.
- Generate site-related invoice statements.

### 7. 📊 Workforce Monitoring
- Centralized employee information.
- Attendance tracking.
- Payroll visibility.
- Operational record management.
- Organized administrative workflows.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack web application framework |
| React 19 | User interface development |
| TypeScript | Type-safe development |
| Tailwind CSS 4 | Styling and responsive design |
| Supabase | Database, authentication and backend services |
| PostgreSQL | Relational database |
| Supabase SSR | Server-side authentication |
| HTML5 QR Code | QR-based attendance scanning |
| jsPDF | PDF generation |
| jsPDF AutoTable | Structured PDF reports |
| Recharts | Data visualization |
| Lucide React | Icons |
| Vercel | Application deployment |

## 🏗️ Project Architecture

The application follows a modern full-stack architecture.

```text
                 CHOWKIDARS PLATFORM
                         |
                         |
                  Next.js Application
                         |
              +----------+----------+
              |                     |
          Admin Panel          Guard Interface
              |                     |
              |                     |
       Workforce Management    QR Attendance
              |                     |
              +----------+----------+
                         |
                   Supabase Backend
                         |
              +----------+----------+
              |                     |
          PostgreSQL           Authentication
              |
       +------+------+ 
       |      |      |
     Guards Sites Attendance
       |
     Payroll & Salary Records
       |
    PDF Reports & Statements
```

## 📂 Project Structure

```text
Chowkidars_website/
│
├── app/                    # Next.js application routes and pages
│
├── components/             # Reusable UI components
│
├── hooks/                  # Custom React hooks
│
├── lib/                    # Utilities and Supabase integration
│
├── migrations/             # Database migrations
│
├── public/                 # Static assets
│
├── scripts/                # Database and utility scripts
│
├── styles/                 # Global styling
│
├── .env.example            # Environment variable template
│
├── DATABASE_SETUP.sql      # Database setup
│
├── package.json            # Project dependencies
│
└── README.md               # Project documentation
```

## 🚀 Getting Started

Follow these steps to run the project locally.

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git
- A Supabase account

### 1. Clone the Repository

```bash
git clone https://github.com/Harsha007-stack/Chowkidars_website.git
```

### 2. Navigate to the Project

```bash
cd Chowkidars_website
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the root directory.

Add the following variables:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url

NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

RESEND_API_KEY=your_resend_api_key

NOTIFY_FROM_EMAIL=your_verified_sender_email
```

**Important:** Never expose your Supabase Service Role Key or other private credentials in frontend code or commit them to GitHub.

### 5. Configure Supabase Database

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Configure the database using the SQL setup scripts included in this repository.
4. Apply the required migrations.
5. Configure authentication and database security policies.
6. Add the Supabase credentials to `.env.local`.

Refer to the repository's setup and migration documentation for additional instructions.

### 6. Run the Development Server

```bash
npm run dev
```

Open your browser and navigate to:

```text
http://localhost:3000
```

### 7. Build for Production

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

---

## 🔐 Security & Data Management

The application uses Supabase authentication and database security mechanisms.

Important security practices:

- Keep service-role credentials server-side.
- Configure Row Level Security (RLS) policies.
- Restrict administrative operations to authorized users.
- Protect employee and payroll information.
- Validate attendance and database operations.

## 🎯 Project Objectives

- Digitize security agency workforce management.
- Reduce manual attendance management.
- Simplify salary and payroll processing.
- Improve transparency in employee attendance.
- Generate structured salary and invoice reports.
- Provide centralized operational management.
- Build a scalable platform for security agencies.

## 🔮 Future Enhancements

Potential improvements include:

- Advanced analytics and workforce insights.
- Multi-branch agency management.
- Automated notifications and reminders.
- Enhanced attendance verification.
- More comprehensive payroll and financial reporting.
- Mobile-friendly guard application.

## 👨‍💻 Developer

**Harshavardhan S Kale**

- GitHub: [@Harsha007-stack](https://github.com/Harsha007-stack)
- Project Repository: [Chowkidars Website](https://github.com/Harsha007-stack/Chowkidars_website)
- Live Application: [Chowkidars](https://chowkidars-website.vercel.app)

## 📜 License

This project is currently maintained as a private business-oriented software initiative. Contact the repository owner before reusing or distributing the code.

---

<p align="center">
  <b>Chowkidars – Your Safety, Our Duty.</b>
  <br/>
  Built to modernize security workforce management.
</p>
