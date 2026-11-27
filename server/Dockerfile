# Multi-stage production Dockerfile for PlateShare Backend API
FROM node:20-alpine AS base

WORKDIR /app

# Install dependencies required for native modules (bcrypt)
RUN apk add --no-cache python3 make g++

COPY package*.json ./

RUN npm ci --only=production

COPY . .

# Create uploads directory and ensure write permissions
RUN mkdir -p uploads && chown -R node:node /app

USER node

EXPOSE 5000

CMD ["node", "src/server.js"]
