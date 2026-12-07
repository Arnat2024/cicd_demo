FROM node:20-alpine

WORKDIR /code

# Встановлюємо залежності
COPY package*.json ./
RUN npm ci --omit=dev

# Копіюємо код застосунку
COPY . .

EXPOSE 8000
CMD ["node", "index.js"]