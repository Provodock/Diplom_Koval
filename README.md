# GradeForge LMS

[🇺🇦 Українська](#ukrainian) | [🇬🇧 English](#english)

---

<a id="ukrainian"></a>
## 🇺🇦 Українська версія

**GradeForge** — це сучасна повнофункціональна система управління навчанням (LMS), розроблена для університетів і навчальних закладів. Система забезпечує прозорий та зручний контроль навчального процесу: від виставлення оцінок до масового імпорту студентів та відстеження атестацій.

---

###  Можливості системи

####  Ролева модель (RBAC)
- **Адміністратор**: повний контроль над усіма сутностями системи.
- **Лектор**: головний викладач курсу, керує завданнями, студентами та практиками.
- **Практик**: другорядний викладач, може виставляти оцінки, але не має доступу до адміністративних функцій курсу.
- **Студент**: переглядає свої бали, здає роботи, приєднується до курсів.

####  Управління курсами
- Створення курсів із кодом доступу (постійний + тимчасовий 24-годинний).
- Зарахування студентів за кодом або через адмінпанель (по групах, файлах).
- Архівація курсів (блокування здачі робіт і редагування).
- Прикріплення декількох викладачів-практиків до одного курсу.
- Підтримка WYSIWYG-описів для завдань.

####  Завдання та оцінювання
- Створення завдань із дедлайном, максимальним балом та посиланням на тест.
- Виставлення балів по всіх студентах у табличному вигляді (один сабміт = усі зміни).
- Підтримка коментарів до оцінок та функція "Відправити на перездачу".
- Завантаження файлів (PDF та інші формати) студентами, перегляд та скачування викладачами.
- Захист від дублювання оцінок: система розрізняє нову оцінку від зміни існуючої.
- Відкликання зданої роботи студентом.
- Порівняння дати здачі з дедлайном (відображення "запізно/вчасно").

####  Атестація
- Гнучке налаштування умов атестації (за балами, за завданнями або змішана модель).
- Логіка OR/AND для завдань.
- Блокування умов атестації після їх підтвердження ("заморозка").
- Ручний режим атестації — викладач може виставити атестацію вручну.

####  Система сповіщень
Реальні сповіщення в браузері для:
- Нової оцінки (`📝`)
- Зміни оцінки (`✏️`)
- Нового коментаря від викладача (`💬`)
- Оновлення завдання/дедлайну (`⏳`)
- Нагадування про дедлайн за 24 години (`⏰`, автоматично щогодини)
- Зарахування на курс (`🎓`)
- Здачі роботи студентом (для викладачів) (`📥`)
- Архівації/розархівації курсу (`🗄️/📂`)
- Ручного оновлення атестації (`✅`)
- Вирішення звернення в підтримку (`📩`)
- Нового тікету підтримки (для адмінів) (`🆘`)

####  Масовий імпорт студентів
- Підтримка форматів: `.xlsx`, `.xls`, `.docx`, `.pdf`.
- Автоматичне визначення групи, генерація логіну та пароля.
- Видача архіву `.zip` з логінами/паролями по кожній групі (DOCX).
- Зарахування студентів на курс безпосередньо при створенні.

####  Пошук та аналітика
- Публічний пошук студентів за іменем або групою.
- Аналітика успішності: графіки балів, рейтинг груп, відсоток здачі дедлайнів.
- Відображення середнього балу, кількості завершених і активних курсів.

####  Адмінпанель
- Управління всіма користувачами (створення, редагування, скидання пароля, видалення).
- Управління групами (видалення разом із усіма студентами).
- Управління курсами (архівація, видалення, редагування будь-якого курсу).
- Перегляд системного журналу подій (Activity Log) у реальному часі.
- Управління зверненнями (тікети): взяти в роботу, закрити, переглянути скріншот.
- Налаштування системи: назва, часовий пояс, режим техробіт, ліміт файлів, кількість курсів на викладача.

####  Безпека
- Хешування паролів через `bcrypt`.
- Сесії, що зберігаються в PostgreSQL (не в пам'яті).
- Захист від брутфорс атак через `express-rate-limit`.
- Відновлення пароля через email (6-значний код, відправка через nodemailer).
- Режим технічного обслуговування (maintenance mode) — блокує доступ для всіх, крім адмінів.

####  Локалізація
- Повна підтримка двох мов: 🇺🇦 **Українська** та 🇬🇧 **Англійська**.
- Перемикання мови без перезавантаження сторінки.

---

### Налаштування та запуск

#### Передумови
Переконайтеся, що встановлено: [Node.js 18+](https://nodejs.org/), [Git](https://git-scm.com/), [PostgreSQL 15](https://www.postgresql.org/).

#### 1. Клонування репозиторію
```bash
git clone https://github.com/Provodock/Diplom_Koval.git
cd Diplom_Koval
```

#### 2. Встановлення залежностей
```bash
npm install
cd client && npm install
cd ..
```

#### 3. Налаштування `.env`
```bash
cp .env.example .env
```
Відредагуйте `.env`:
```env
PORT=3000
DATABASE_URL=postgres://user:password@localhost:5432/gradeforge
SESSION_SECRET=your_super_secret_key_here
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password
```

#### 4. Запуск для розробки
```bash
# Термінал 1 — Бекенд (API + автоматична синхронізація БД)
npm run start

# Термінал 2 — Фронтенд (Vite dev-сервер)
cd client && npm run dev
```
Сайт доступний за адресою: [http://localhost:5173](http://localhost:5173)

> **За замовчуванням** при першому запуску автоматично створюється адмін-акаунт: **логін** `admin`, **пароль** `admin`. Змініть пароль одразу після першого входу!

---

###  Розгортання через Docker

```bash
# Налаштуйте .env
cp .env.example .env
nano .env

# Запустіть усі сервіси (PostgreSQL + API + Nginx)
sudo docker compose up -d --build
```

Сайт буде доступний за IP-адресою сервера на порту `80`.
Опціонально: вкажіть домен у `nginx/conf.d/default.conf`.

---
<br><br>

<a id="english"></a>
## 🇬🇧 English Version

**GradeForge** is a modern, full-featured Learning Management System (LMS) designed for universities and educational institutions. It provides transparent and convenient control over the educational process — from grade management to bulk student imports and attestation tracking.

---

###  Application Features

####  Role-Based Access Control (RBAC)
- **Administrator**: Full control over all system entities.
- **Lecturer**: Primary course teacher, manages assignments, students, and practitioners.
- **Practitioner**: Secondary teacher, can grade students but lacks admin course features.
- **Student**: Views grades, submits work, and joins courses.

####  Course Management
- Create courses with permanent and temporary 24-hour access codes.
- Enroll students via code or through the admin panel (by groups or file upload).
- Archive courses to block submission and editing.
- Attach multiple practitioner teachers to a single course.
- WYSIWYG-rich descriptions for assignments.

####  Assignments & Grading
- Create assignments with deadlines, max scores, and optional test links.
- Grade all students in a spreadsheet-like interface (one submit saves all changes).
- Comment on grades and use "Send to Retake" functionality.
- Student file uploads (PDF and other formats), with viewing and downloading for teachers.
- Smart grade change detection: distinguishes between new grades and updates.
- Students can revoke previously submitted work.
- Deadline comparison display ("on time" / "late").

####  Attestation System
- Flexible attestation conditions (by score, by assignments, or a mixed model).
- OR/AND logic for mandatory assignment groups.
- Lock attestation conditions after confirmation (freeze).
- Manual attestation mode — teachers can override attestation status manually.

####  Notification System
Real-time in-browser notifications for:
- New grade (`📝`)
- Updated grade (`✏️`)
- New teacher comment (`💬`)
- Assignment update or deadline change (`⏳`)
- Deadline reminder 24 hours before due (`⏰`, automated hourly check)
- Course enrollment (`🎓`)
- Student file submission (for teachers) (`📥`)
- Course archived/unarchived (`🗄️/📂`)
- Manual attestation update (`✅`)
- Support ticket resolved (`📩`)
- New support ticket created (for admins) (`🆘`)

####  Bulk Student Import
- Supports `.xlsx`, `.xls`, `.docx`, `.pdf` formats.
- Auto-detects groups, generates logins and passwords.
- Exports a `.zip` archive with credentials per group (DOCX files).
- Enrolls students into a course directly upon creation.

####  Search & Analytics
- Public student search by name or group.
- Performance analytics: score charts, group rankings, deadline completion rate.
- Average score, number of active/completed courses per student.

####  Admin Panel
- Full user management (create, edit, reset password, delete).
- Group management (delete entire groups along with all students).
- Course management (archive, delete, edit any course).
- Real-time Activity Log viewer with filtering and pause/resume.
- Support ticket management: take in progress, close, view screenshot.
- System settings: site name, timezone, maintenance mode, file size limit, max courses per teacher.

####  Security
- Password hashing via `bcrypt`.
- Sessions stored in PostgreSQL (not in memory).
- Brute-force protection via `express-rate-limit`.
- Email-based password recovery (6-digit code via nodemailer).
- Maintenance mode — blocks access for all users except admins.

####  Localization
- Full support for two languages: 🇺🇦 **Ukrainian** and 🇬🇧 **English**.
- Language switching without page reload.

---

### ⚙ Setup & Running

#### Prerequisites
Make sure you have installed: [Node.js 18+](https://nodejs.org/), [Git](https://git-scm.com/), [PostgreSQL 15](https://www.postgresql.org/).

#### 1. Clone the repository
```bash
git clone https://github.com/Provodock/Diplom_Koval.git
cd Diplom_Koval
```

#### 2. Install dependencies
```bash
npm install
cd client && npm install
cd ..
```

#### 3. Configure `.env`
```bash
cp .env.example .env
```
Edit `.env`:
```env
PORT=3000
DATABASE_URL=postgres://user:password@localhost:5432/gradeforge
SESSION_SECRET=your_super_secret_key_here
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_gmail_app_password
```

#### 4. Run in development mode
```bash
# Terminal 1 — Backend (API + automatic DB sync)
npm run start

# Terminal 2 — Frontend (Vite dev server)
cd client && npm run dev
```
The app will be available at: [http://localhost:5173](http://localhost:5173)

> **By default**, on first run the system automatically creates an admin account: **login** `admin`, **password** `admin`. Change the password immediately after first login!

---

###  Docker Deployment

```bash
# Set up your .env
cp .env.example .env
nano .env  

# Start all services (PostgreSQL + API + Nginx)
sudo docker compose up -d --build
```

The site will be accessible at your server's IP address on port `80`.
Optionally: set your domain in `nginx/conf.d/default.conf`.
