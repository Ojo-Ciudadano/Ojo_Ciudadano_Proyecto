FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN find . -name "schema.prisma" -exec npx prisma generate --schema={} \;
RUN mkdir -p /app/node_modules/.prisma /app/node_modules/@prisma
ARG APP_NAME
RUN npm run build ${APP_NAME}

FROM node:20-alpine AS runner
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/dist ./dist
ARG APP_NAME
ENV APP_MAIN_FILE=dist/apps/${APP_NAME}/main.js
CMD ["sh", "-c", "exec node \"$APP_MAIN_FILE\""]
