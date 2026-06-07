# Створюємо образ
FROM node:20-alpine AS builder

WORKDIR /app

# Копіюємо конфігураційні файли пакетів
COPY package*.json ./
COPY client/package*.json ./client/

# Встановлюємо залежності для бекенду та фронтенду
RUN npm install
RUN cd client && npm install

# Копіюємо весь код проєкту
COPY . .

# Збираємо фронтенд
RUN npm run build:client

# Фінальний легкий образ
FROM node:20-alpine
WORKDIR /app

# Копіюємо package.json та встановлюємо тільки продакшн залежності
COPY package*.json ./
RUN npm install --omit=dev

# Копіюємо бекенд код
COPY . .

# Копіюємо зібраний фронтенд з builder-образу
COPY --from=builder /app/client/dist ./client/dist

# Відкриваємо порт
EXPOSE 3000

CMD ["npm", "run", "start"]
