# ── Stage 1: Build ────────────────────────────────────────────────────
FROM docker.io/library/node:20-alpine AS builder
WORKDIR /app

# Install dependencies first (layer-caches when package.json unchanged)
COPY package.json package-lock.json .npmrc ./
RUN npm install

# Copy source and build
COPY . .
RUN npm run build

# ── Stage 2: Serve ────────────────────────────────────────────────────
FROM docker.io/library/nginx:alpine
RUN rm /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
