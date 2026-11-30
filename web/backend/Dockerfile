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
RUN npm ci --omit=dev && npm i --no-save prisma@7.10.0 dotenv@17.4.2
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/dist ./dist
ARG APP_NAME
ENV APP_NAME=${APP_NAME}
COPY --from=builder /app/apps/${APP_NAME} ./apps/${APP_NAME}
ENV APP_MAIN_FILE=dist/apps/${APP_NAME}/main.js
CMD ["sh", "-c", "if [ \"$RUN_MIGRATIONS\" = \"true\" ] && [ -f \"apps/${APP_NAME}/prisma/schema.prisma\" ]; then (cd \"apps/${APP_NAME}\" && npx prisma migrate deploy); fi && exec node \"$APP_MAIN_FILE\""]
